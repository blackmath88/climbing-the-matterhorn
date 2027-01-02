import {isDeepStrictEqual as equal} from 'node:util';
import {pageBox} from '../pdf-guide/reader.mjs';
import {inbound, ordinaryTags} from './easy-entries.mjs';
import {isolated, nodeText, roleFor} from './finding-repairs.mjs';
import {readString} from './language.mjs';
import {dict, fail, list, ref} from './pdf.mjs';

const rect=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[0]<b[2]&&b[1]<b[3];
const width=b=>b[2]-b[0], height=b=>b[3]-b[1];
const slots=(c,k)=>Array.isArray(c.get(k))?c.get(k):list(k);
const overlaps=(a,b)=>Math.min(a[2],b[2])-Math.max(a[0],b[0])>.01*Math.min(width(a),width(b))&&
  Math.min(a[3],b[3])-Math.max(a[1],b[1])>.02*Math.min(height(a),height(b));
const fits=(b,a)=>{
  const tol=.04*height(b);
  return b[0]>=a[0]-tol&&b[1]>=a[1]-tol&&b[2]<=a[2]+tol&&b[3]<=a[3]+tol;
};
function regions(d,o){
  const bounds=d.c.get(o['/Rect']);
  if(!rect(bounds))return [];
  if(o['/QuadPoints']===undefined)return [bounds];
  const q=d.c.get(o['/QuadPoints']);
  if(!Array.isArray(q)||!q.length||q.length%8||q.length>512||!q.every(Number.isFinite))return [];
  const result=[];
  for(let i=0;i<q.length;i+=8){
    const points=Array.from({length:4},(_,j)=>q.slice(i+j*2,i+j*2+2));
    const x=[...new Set(points.map(p=>p[0]))].sort((a,b)=>a-b),y=[...new Set(points.map(p=>p[1]))].sort((a,b)=>a-b);
    if(x.length!==2||y.length!==2||new Set(points.map(p=>p.join(','))).size!==4)return [];
    const box=[x[0],y[0],x[1],y[1]];
    if(!fits(box,bounds)||result.some(a=>overlaps(a,box)))return [];
    result.push(box);
  }
  return result;
}
function uniqueOwner(d,n){
  const c=d.c, up=n.parent, k=up?.dict['/K'];
  if(!ref(n.ref)||!ref(up?.ref)||n.dict['/P']!==up.ref||n.dict['/NS']!==undefined||
     slots(c,k).filter(v=>v===n.ref).length!==1||ref(k)&&Array.isArray(c.get(k))&&inbound(d,k)!==1||
     n.children.some(x=>x.dict['/P']!==n.ref))return false;
  let count=1+n.children.length;
  for(const v of c.parentTree.values()){
    const a=c.get(v);
    count+=Array.isArray(a)?a.filter(x=>x===n.ref).length:Number(v===n.ref);
  }
  return inbound(d,n.ref)===count;
}

function linkCandidate(d,p,id){
  const {c}=d,o=c.get(id);
  if(o?.['/Subtype']!=='/Link'||!ref(id)||!readString(d,o['/Contents']).trim()||
    o['/P']!==undefined&&o['/P']!==p.ref||((o['/F']??0)&(1|2|32))||
    c.objects.some(x=>x.object===id)||c.pages.flatMap(x=>x.annotations).filter(r=>r===id).length!==1||
    inbound(d,id)!==1||Object.hasOwn(c.get(c.root['/RoleMap'])??{},'/Link'))return null;
  const rs=regions(d,o), key=o['/StructParent'], n=c.nodes.find(x=>x.ref===c.parentTree.get(key));
  if(!rs.length||!Number.isSafeInteger(key)||key<0||n?.role!=='/P'||n.page!==p.n||
    n.objects.length||!uniqueOwner(d,n)||!ref(c.catalog['/StructTreeRoot']))return null;
  const box=pageBox(p,c.get(o['/Rect']));
  const markKey=c.get(p.ref)['/StructParents'], backlinks=c.get(c.parentTree.get(markKey));
  if(!box||!Number.isSafeInteger(markKey)||!Array.isArray(backlinks)||key===markKey)return null;
  if(p.unmarked.some(e=>e.kind==='text'&&rect(e.box)&&rs.some(a=>overlaps(e.box,a))))return null;
  const picked=[];
  const other=p.annotations.filter(r=>r!==id&&c.get(r)?.['/Subtype']==='/Link').flatMap(r=>regions(d,c.get(r)));
  const used=new Map();
  for(const m of p.marks){
    const texts=m.events.filter(e=>e.kind==='text'&&rect(e.box));
    if(!texts.some(e=>rs.some(a=>overlaps(e.box,a))))continue;
    if(m.node!==n||m.scope!==p.ref||m.artifact||m.children.length||!Number.isSafeInteger(m.mcid)||backlinks[m.mcid]!==n.ref||
      !texts.length||m.events.some(e=>e.clipped)||p.marks.some(a=>a.children.includes(m)))return null;
    for(const e of texts){
      const spots=rs.filter(a=>fits(e.box,a));
      if(!e.text?.trim()||spots.length!==1||other.some(a=>overlaps(e.box,a)))return null;
      const a=spots[0], seen=used.get(a)??[];
      seen.push(e.box);used.set(a,seen);
    }
    if(m.events.some(e=>!texts.includes(e)&&!(e.kind==='path'&&e.paint==='S'&&e.box?.[1]===e.box?.[3]&&
       texts.some(t=>Math.abs(e.box[0]-t.box[0])<.1*height(t.box)&&Math.abs(e.box[2]-t.box[2])<.1*height(t.box)&&
       t.box[1]-e.box[1]>=0&&t.box[1]-e.box[1]<.35*height(t.box)))))return null;
    picked.push(m);
  }
  if(!picked.length||rs.some(a=>!used.has(a)||Math.max(...used.get(a).map(b=>b[2]))-
      Math.min(...used.get(a).map(b=>b[0]))<.65*width(a)))return null;
  const kids=slots(c,n.dict['/K']);
  const positions=picked.map(m=>kids.findIndex(v=>{
    const a=c.get(v);
    return a===m.mcid||a?.['/MCID']===m.mcid&&a['/Stm']===undefined&&
      (a['/Pg']===undefined||a['/Pg']===p.ref);
  })).sort((a,b)=>a-b);
  if(positions[0]<0||positions.some((i,j)=>i!==positions[0]+j||n.items[i]!==picked[j])||
    n.items.length!==kids.length||ref(n.dict['/K'])&&Array.isArray(c.get(n.dict['/K']))&&inbound(d,n.dict['/K'])!==1)return null;
  return {condition:'28-011',object:id,page:p.n,box,anchor:'note-link:'+id,kind:'clear',ask:null,
    title:'Soll dieser markierte Text als Link gelesen werden?',
    before:'Der sichtbare Link gehört zu einem Absatz, ist aber nicht als Link gekennzeichnet.',
    after:'Der markierte Text wird zusammen mit dem vorhandenen Link gelesen.',
    change:'Das Ziel, der sichtbare Text und seine Position bleiben gleich.',
    certainty:'Die Linkfläche gehört eindeutig zu diesem markierten Text.',
    edit:{op:'note-link',object:id,row:n.ref,page:p.ref,key,markKey,
      mcids:picked.map(m=>m.mcid),items:positions.map(i=>kids[i])}};
}
export function linkActions(d){
  return ordinaryTags(d)?d.c.pages.flatMap(p=>p.annotations.flatMap(id=>linkCandidate(d,p,id)??[])):[];
}
export function linkAction(d,f){
  if(f.condition!=='28-011')return null;
  const hits=linkActions(d).filter(a=>(!f.page||a.page===f.page)&&(!f.place.object||
    f.place.object===a.object||f.place.object===a.edit.row)&&(!f.place.box||overlaps(f.place.box,a.box)));
  return hits.length===1?hits[0]:null;
}
const labelKey=s=>s.normalize('NFC').replace(/\s+/gu,' ').replace(/:\s*$/u,'').trim();
export function fieldActions(d){
  if(!ordinaryTags(d)||Object.hasOwn(d.c.get(d.c.root['/RoleMap'])??{},'/Form'))return [];
  const {c}=d,out=[];
  for(const entry of c.objects){
    const {dict:o,node:n,page,object}=entry,p=c.pages[page-1],r=c.get(o['/Rect']),key=o['/StructParent'];
    const name=labelKey(readString(d,o['/TU'])), b=n.box;
    if(o['/Subtype']!=='/Widget'||!name||n.role!=='/P'||!p||n.page!==page||!rect(r)||!rect(b)||
      !isolated(d,n)||n.objects.length!==1||n.children.length||!n.marks.length||n.items.length!==n.marks.length+1||
      n.items.at(-1)!==entry||!Number.isSafeInteger(key)||c.parentTree.get(key)!==n.ref||
      n.marks.some(m=>m.artifact||m.page!==page||m.children.length||m.events.some(e=>e.kind!=='text'||e.clipped||!e.text))||
      (o['/F']??0)&(1|2|32)||c.pages.flatMap(q=>q.annotations).filter(a=>a===object).length!==1||
      c.objects.filter(a=>a.object===object).length!==1||labelKey(nodeText(n))!==name)continue;
    const h=height(b),beside=b[0]>=r[2]&&b[0]-r[2]<=2*h&&b[1]<r[3]&&b[3]>r[1],
      above=Math.abs(b[0]-r[0])<.5*h&&b[1]>=r[3]&&b[1]-r[3]<=1.5*h;
    if(!beside&&!above)continue;
    const items=slots(c,n.dict['/K']), objr=items.at(-1), backlink=c.get(objr);
    if(backlink?.['/Type']!=='/OBJR'||backlink['/Obj']!==object||
      backlink['/Pg']!==undefined&&backlink['/Pg']!==p.ref||ref(objr)&&inbound(d,objr)!==1)continue;
    out.push({condition:'28-010',object,page,box:pageBox(p,r),anchor:'note-form:'+object,kind:'clear',ask:null,
      title:'Soll das Feld als Formularfeld gelesen werden?',before:'Das Feld steht zusammen mit seiner Beschriftung in einem Absatz.',
      after:'Auf die Beschriftung folgt die eigene Kennzeichnung des Formularfelds.',
      change:'Das Feld, sein Wert und seine sichtbare Beschriftung bleiben gleich.',
      certainty:'Die hinterlegte Feldbeschriftung stimmt mit dem sichtbaren Text an dieser Stelle überein.',
      edit:{op:'note-link',mode:'widget',object,row:n.ref,page:p.ref,key,items:[objr]}});
  }
  return out;
}
export function fieldAction(d,f){
  if(f.condition!=='28-010')return null;
  const hits=fieldActions(d).filter(a=>(!f.page||a.page===f.page)&&(!f.place.object||
    f.place.object===a.object||f.place.object===a.edit.row)&&(!f.place.box||a.box&&overlaps(f.place.box,a.box)));
  return hits.length===1?hits[0]:null;
}
export function writeLink(d,e,at,allocate){
  const {c}=d,row=at(e.row), root=at(c.catalog['/StructTreeRoot']), items=slots(c,row['/K']).slice();
  const indexes=items.flatMap((k,i)=>equal(k,e.items[0])?[i]:[]);
  if(indexes.length!==1||!equal(items.slice(indexes[0],indexes[0]+e.items.length),e.items))
    fail('Die Linkbeschriftung steht nicht mehr an der gezeigten Stelle.');
  const form=e.mode==='widget';
  const tag=allocate({'/Type':'/StructElem','/S':roleFor(d,null,form?'/Form':'/Link'),'/P':e.row,'/Pg':e.page,
    '/K':form?e.items[0]:[...e.items,{'/Type':'/OBJR','/Obj':e.object,'/Pg':e.page}]});
  items.splice(indexes[0],e.items.length,tag);row['/K']=items;
  const updated=new Set();
  function visit(r,depth=0){
    const source=c.get(r);
    if(depth>32||!dict(source))fail('Das Verzeichnis der Lesestruktur ist nicht lesbar.');
    const nums=c.get(source['/Nums']), branches=c.get(source['/Kids']);
    if(Array.isArray(nums)&&branches===undefined&&nums.length%2===0){
      const next=[...nums];
      for(let i=0;i<nums.length;i+=2){
        const key=nums[i];
        if(key!==e.key&&key!==e.markKey)continue;
        if(updated.has(key))fail('Die Zuordnung steht mehrfach im Verzeichnis.');
        updated.add(key);
        if(key===e.key){
          if(nums[i+1]!==e.row)fail('Der Link gehört zu einer anderen Kennzeichnung.');
          next[i+1]=tag;
        }else{
          const owners=c.get(nums[i+1]);
          if(!Array.isArray(owners)||e.mcids.some(m=>owners[m]!==e.row))fail('Der Linktext wird anders zugeordnet.');
          const copy=[...owners];
          for(const m of e.mcids)copy[m]=tag;
          next[i+1]=copy;
        }
      }
      if(equal(nums,next))return r;
      if(ref(r)&&inbound(d,r)!==1||ref(source['/Nums'])&&inbound(d,source['/Nums'])!==1)
        fail('Die Zuordnung wird an mehreren Stellen verwendet.');
      // Ein eigenes Objekt bleibt ein eigenes Objekt, damit spätere Seitenänderungen es wiederfinden.
      if(ref(r)){at(r)['/Nums']=next;return r;}
      return {...source,'/Nums':next};
    }
    if(!Array.isArray(branches)||!branches.length||nums!==undefined)fail('Das Verzeichnis ist nicht eindeutig.');
    const children=branches.map(child=>visit(child,depth+1));
    if(children.every((x,i)=>x===branches[i]))return r;
    if(ref(r)&&inbound(d,r)!==1||ref(source['/Kids'])&&inbound(d,source['/Kids'])!==1)
      fail('Das Verzeichnis wird an mehreren Stellen verwendet.');
    if(ref(r)){at(r)['/Kids']=children;return r;}
    return {...source,'/Kids':children};
  }
  const tree=visit(root['/ParentTree']);
  if(updated.size!==(form?1:2))fail('Die Zuordnung für das Feld oder den Link fehlt.');
  if(tree!==root['/ParentTree'])root['/ParentTree']=tree;
}
