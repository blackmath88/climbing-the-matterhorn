import {isDeepStrictEqual as equal} from 'node:util';
import {canBindAnnotation, inbound, linkAnnotation} from './easy-entries.mjs';
import {isolated, nodeText} from './finding-repairs.mjs';
import {readString} from './language.mjs';
import {dict, fail, list, ref} from './pdf.mjs';
import {outline, outside, overlap, pageMark, picture} from './page-repairs.mjs';

const groups=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const show=new Set(['Tj','TJ',"'",'"']);
const paint=new Set(['Do','sh','f','f*','F','s','S','b','B','B*','b*']);
const rect=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[0]<b[2]&&b[1]<b[3];
const w=b=>b[2]-b[0],h=b=>b[3]-b[1];
const tight=(a,b)=>a[0]>=b[0]-.06*h(a)&&a[2]<=b[2]+.06*h(a)&&a[1]>=b[1]-.06*h(a)&&a[3]<=b[3]+.06*h(a);
const part=(d,n)=>list(d.c.get(n.dict['/K']));
const normalized=s=>s.normalize('NFC').replace(/\s+/gu,' ').trim();
const compact=s=>normalized(s).replace(/ /gu,'');
const labelKey=s=>normalized(s).replace(/:\s*$/u,'').toLocaleLowerCase();
const view=(d,p,o)=>picture(p,d.c.get(o['/Rect']));
function open(d,p,id,o,type){
  const flags=d.c.get(o?.['/F'])??0;
  return ref(id)&&o?.['/Subtype']===type&&rect(d.c.get(o['/Rect']))&&Number.isSafeInteger(flags)&&flags>=0&&
    (!o['/P']||o['/P']===p.ref)&&!(flags&(1|2|32))&&o['/StructParent']===undefined&&
    d.c.pages.flatMap(q=>q.annotations).filter(a=>a===id).length===1&&!d.c.objects.some(a=>a.object===id);
}
function areas(d,o){
  const b=d.c.get(o['/Rect']);
  if(o['/QuadPoints']===undefined)return [b];
  const q=d.c.get(o['/QuadPoints']);
  if(!Array.isArray(q)||![8,16].includes(q.length)||!q.every(Number.isFinite))return [];
  const boxes=[];
  for(let i=0;i<q.length;i+=8){
    const a=Array.from({length:4},(_,j)=>q.slice(i+j*2,i+j*2+2));
    const x=[...new Set(a.map(k=>k[0]))].sort((a,b)=>a-b),y=[...new Set(a.map(k=>k[1]))].sort((a,b)=>a-b);
    if(x.length!==2||y.length!==2||new Set(a.map(k=>k.join('/'))).size!==4)return [];
    const r=[x[0],y[0],x[1],y[1]];
    if(!tight(r,b)||boxes.some(s=>overlap(r,s)))return [];
    boxes.push(r);
  }
  return boxes;
}
function relabelPlans(d,p,id,o){
  if(!open(d,p,id,o,'/Link')||inbound(d,id)!==1||!readString(d,o['/Contents']).trim())return null;
  const c=d.c, rs=areas(d,o), box=view(d,p,o);
  if(!rs.length||!box||Object.hasOwn(c.get(c.root['/RoleMap'])??{},'/Link'))return null;
  const command=c.get(o['/A']), uri=readString(d,command?.['/URI']), contents=readString(d,o['/Contents']);
  const expected=[contents,...(command?.['/S']==='/URI'?[uri,uri.replace(/^mailto:/iu,'')]:[])].filter(Boolean).map(compact);
  const competing=p.annotations.filter(r=>r!==id&&c.get(r)?.['/Subtype']==='/Link')
    .map(r=>c.get(c.get(r)['/Rect'])).filter(rect);
  const hits=[];
  function intersects(e){return e.kind==='text'&&rect(e.box)&&rs.some(a=>overlap(e.box,a));}
  if(p.unmarked.some(intersects))return null;
  for(const m of p.marks){
    if(!m.events.some(intersects))continue;
    if(!m.node||m.artifact||m.scope!==p.ref||m.children.length||m.node.role!=='/P'||
       !Number.isSafeInteger(m.mcid)||Object.keys(m.props??{}).some(k=>k!=='/MCID')||
       p.marks.some(k=>k.children.includes(m)))return null;
    const matched=[];
    for(const [index,e] of m.events.entries()){
      if(!intersects(e))continue;
      const spots=rs.filter(a=>tight(e.box,a));
      if(spots.length!==1||!e.exact||!e.straight||e.invisible||e.clipped||!e.text?.trim()||competing.some(b=>overlap(b,e.box)))return null;
      matched.push({index,e,area:spots[0]});
    }
    if(!matched.length)return null;
    const under=e=>e.kind==='path'&&e.paint==='S'&&!e.clipped&&e.box?.[1]===e.box?.[3]&&matched.some(({e:t})=>
      Math.abs(e.box[0]-t.box[0])<.08*h(t.box)&&Math.abs(e.box[2]-t.box[2])<.08*h(t.box)&&
      e.box[1]<=t.box[1]&&t.box[1]-e.box[1]<.35*h(t.box));
    if(m.events.some(e=>e.kind!=='text'&&!under(e)))return null;
    if(matched.length!==m.events.filter(e=>e.kind==='text').length&&m.events.some(e=>e.kind!=='text'))return null;
    hits.push({m,matched});
  }
  if(!hits.length||hits.length>6)return null;
  const ordered=hits.flatMap(k=>k.matched).sort((a,b)=>a.e.order-b.e.order);
  const spoken=ordered.map(k=>k.e.text).join(' ');
  if(!expected.includes(compact(spoken)))return null;
  for(const area of rs){
    const runs=ordered.filter(x=>x.area===area);
    if(!runs.length||Math.max(...runs.map(x=>x.e.box[2]))-Math.min(...runs.map(x=>x.e.box[0]))<.65*w(area))return null;
  }
  const n=hits[0].m.node, kids=part(d,n);
  if(!isolated(d,n)||n.page!==p.n||n.objects.length||kids.length!==n.items.length||hits.some(x=>x.m.node!==n))return null;
  const markKey=c.get(p.ref)['/StructParents'], backlinks=c.get(c.parentTree.get(markKey));
  if(!Array.isArray(backlinks)||hits.some(x=>backlinks[x.m.mcid]!==n.ref))return null;
  const targets=hits.map(({m,matched})=>{
    const index=n.items.indexOf(m), value=c.get(kids[index]);
    if(index<0||value!==m.mcid&&(value?.['/MCID']!==m.mcid||value['/Stm']!==undefined||
      value['/Pg']!==undefined&&value['/Pg']!==p.ref))throw Error('Die Textmarkierung ist nicht eindeutig.');
    const entire=matched.length===m.events.filter(e=>e.kind==='text').length;
    if(entire)return {index,items:[{mcid:m.mcid,link:true}],target:null};
    // A text-show operator is indivisible here. When the marked piece contains
    // separate text commands, reframe each exact run without changing an operand.
    const t=pageMark(d,m);
    if(t.form||t.mark.parent||t.mark.children.length||m.events.some(e=>e.kind!=='text'||e.clipped||e.invisible||!e.exact))return null;
    const inside=t.ops.flatMap((op,i)=>i>t.at&&i<t.mark.endIndex?[[op,i]]:[]);
    if(inside.some(([op])=>paint.has(op.op)))return null;
    const displays=inside.filter(([op])=>show.has(op.op));
    if(displays.length!==m.events.length||displays.length>24)return null;
    const set=new Set(matched.map(k=>k.index));
    const pieces=displays.map(([,i],k)=>({mcid:k===0?m.mcid:null,link:set.has(k),at:i,tag:m.tag}));
    return {index,items:pieces,target:{page:t.page,position:t.position,at:t.at}};
  }).sort((a,b)=>a?.index-b?.index);
  if(targets.some(t=>!t)||targets.some((t,i)=>t.index!==targets[0].index+i))return null;
  const sequence=targets.flatMap(t=>t.items.map(k=>k.link)), begin=sequence.indexOf(true), end=sequence.lastIndexOf(true);
  if(begin<0||sequence.slice(begin,end+1).some(x=>!x))return null;
  let next=Math.max(backlinks.length,0,...p.marks.filter(m=>m.scope===p.ref&&m.mcid!==null).map(m=>m.mcid+1));
  for(const t of targets)for(const k of t.items)if(k.mcid===null)k.mcid=next++;
  if(next>100000)return null;
  const op=targets.some(t=>t.target)?'page-wide-link':'grid-wide-link';
  return outline(d,{condition:'28-011',page:p.n},{object:id,box,area:'breiten-link:'+id,
    title:'Gehört der Link zu «'+normalized(spoken).slice(0,120)+'»?',
    before:'Die sichtbare Linkstelle hat keine eigene Kennzeichnung.',after:'Nur der gezeigte Text wird mit dem vorhandenen Link verbunden.',
    edit:{op,object:id,row:n.ref,page:p.ref,markKey,targets},
    change:'Linkziel, Text, Feldwerte und sichtbare Seitenbefehle bleiben unverändert.'});
}

function labelPosition(b,r){
  if(!rect(b))return false;
  const unit=h(b);
  const vertical=Math.min(b[3],r[3])-Math.max(b[1],r[1])>=.55*unit;
  return vertical&&(b[2]<=r[0]&&r[0]-b[2]<=3*unit||b[0]>=r[2]&&b[0]-r[2]<=2*unit)||
    b[1]>=r[3]&&b[1]-r[3]<=1.5*unit&&Math.abs(b[0]-r[0])<=.6*unit;
}
function looseField(d,p,id,o){
  const c=d.c,r=c.get(o['/Rect']), box=view(d,p,o), tooltip=labelKey(readString(d,o['/TU']));
  if(!open(d,p,id,o,'/Widget')||!box||!tooltip||o['/Kids']!==undefined||o['/Parent']!==undefined||
     !['/Tx','/Btn','/Ch'].includes(o['/FT'])||inbound(d,id)!==2||
     list(c.get(c.get(c.catalog['/AcroForm'])?.['/Fields'])).filter(x=>x===id).length!==1||
     Object.hasOwn(c.get(c.root['/RoleMap'])??{},'/Form'))return null;
  const candidates=c.nodes.filter(n=>n.role==='/P'&&n.page===p.n&&n.items.length===n.marks.length&&n.marks.length&&
    groups.has(n.parent?.role)&&n.parent.items.length===n.parent.children.length&&labelPosition(n.box,r)&&
    n.marks.every(m=>!m.artifact&&!m.children.length&&m.events.every(e=>e.kind==='text'&&!e.clipped&&!e.invisible))&&
    nodeText(n)&&isolated(d,n)&&isolated(d,n.parent));
  const exact=candidates.filter(n=>labelKey(nodeText(n))===tooltip);
  const labels=exact.length?exact:candidates.filter(n=>/:$/u.test(nodeText(n)));
  if(labels.length!==1)return null;
  const [label]=labels, host=label.parent, ks=part(d,host), at=ks.indexOf(label.ref);
  if(at<0||ks.length!==host.children.length||ks.some((r,i)=>r!==host.children[i].ref))return null;
  const rest=p.annotations.filter(r=>r!==id&&c.get(r)?.['/Subtype']==='/Widget').map(r=>c.get(c.get(r)['/Rect'])).filter(rect);
  if(rest.some(b=>overlap(b,r)||labelPosition(label.box,b)))return null;
  if(!exact.length){
    // A description need not be verbatim. Keep this fallback to a printed
    // prompt with a witnessed neighbouring label/field pair in this section.
    const peer=host.children.some((n,i)=>n.role==='/P'&&n.page===p.n&&n!==label&&/:$/u.test(nodeText(n))&&
      host.children[i+1]?.role==='/Form'&&host.children[i+1].objects.some(item=>
        item.dict['/Subtype']==='/Widget'&&labelPosition(n.box,c.get(item.dict['/Rect']))));
    if(!peer)return null;
  }
  return outline(d,{condition:'28-010',page:p.n},{object:id,box,area:'breiten-feld:'+id,
    title:'Gehört dieses Feld zu «'+nodeText(label).slice(0,140)+'»?',
    before:'Das sichtbare Feld fehlt in der Lesereihenfolge.',after:'Das Feld wird nach seiner sichtbaren Beschriftung gelesen.',
    edit:{op:'easy-entry',mode:'widget-add',object:id,row:host.ref,after:label.ref,page:p.ref},
    change:'Feldwert, Feldbeschreibung und Seitenbild bleiben gleich.'});
}
export function wideAnnotationActions(d,condition,page=null){
  if(!['28-010','28-011'].includes(condition)||!canBindAnnotation(d))return [];
  return d.c.pages.filter(p=>!page||page===p.n).flatMap(p=>p.annotations.flatMap(id=>{
    const o=d.c.get(id);
    if(!dict(o))return [];
    try {return (condition==='28-011'?relabelPlans(d,p,id,o):looseField(d,p,id,o))??[];}
    catch{return [];}
  }));
}
export function proposeWideAnnotation(d,f){
  if(!['28-010','28-011'].includes(f.condition)||!f.page||!f.place.object&&!f.place.box)return null;
  const hits=wideAnnotationActions(d,f.condition,f.page).filter(a=>
    (!f.place.object||[a.object,a.edit.row].includes(f.place.object))&&(!f.place.box||overlap(f.place.box,a.box)));
  return hits.length===1?hits[0]:hits.length>1?outside('Mehrere sichtbare Felder oder Links passen zu diesem Hinweis.'):null;
}

const linkEdit=e=>e.op==='grid-wide-link'||e.op==='page-wide-link';
function retainTreeObjects(d,raw,next,prior,at,depth=0){
  if(next===prior||ref(next))return next;
  const old=ref(prior)?d.raw['obj:'+prior]?.value:prior;
  if(depth>32||!dict(old)||!dict(next)||ref(prior)&&inbound(d,prior)!==1)
    fail('Ein Verzeichniseintrag lässt sich nicht getrennt erhalten.');
  const value={...next}, resolve=v=>ref(v)?raw['obj:'+v]?.value:v;
  const original=d.c.get(old['/Kids']), children=resolve(value['/Kids']);
  if(Array.isArray(original)){
    if(!Array.isArray(children)||children.length!==original.length)
      fail('Die Unterteilung des Verzeichnisses hat sich geändert.');
    value['/Kids']=children.map((v,i)=>retainTreeObjects(d,raw,v,original[i],at,depth+1));
  }else if(!Array.isArray(resolve(value['/Nums'])))fail('Dem Verzeichniseintrag fehlen Zahlen.');
  if(!ref(prior))return value;
  Object.assign(at(prior),value);
  return prior;
}

export function writeWideLink(d,raw,e,at,allocate){
  const n=at(e.row), old=part(d,{dict:n}), consumed=e.targets.map(t=>t.index);
  if(!consumed.length||consumed.some((i,j)=>i!==consumed[0]+j))fail('Die Lesestelle des Links ist nicht zusammenhängend.');
  const runs=e.targets.flatMap(t=>t.items), start=runs.findIndex(k=>k.link), end=runs.findLastIndex(k=>k.link);
  const marker=k=>k.mcid;
  const ids=runs.slice(start,end+1).map(marker);
  const tag=allocate({'/Type':'/StructElem','/S':'/Link','/P':e.row,'/Pg':e.page,'/K':ids});
  const kids=[...old.slice(0,consumed[0]),...runs.slice(0,start).map(marker),tag,
    ...runs.slice(end+1).map(marker),...old.slice(consumed.at(-1)+1)];
  n['/K']=kids;
  const get=r=>ref(r)?raw['obj:'+r]?.value:r;
  const prior=d.c.get(d.c.parentTree.get(e.markKey));
  let found=0;
  const walk=(r,depth=0)=>{
    const a=get(r);
    if(!dict(a)||depth>32)fail('Das Verzeichnis der Lesestruktur ist nicht eindeutig.');
    const list=get(a['/Nums']), branches=get(a['/Kids']);
    if(Array.isArray(list)&&branches===undefined){
      const i=list.findIndex((k,i)=>i%2===0&&k===e.markKey);
      if(i<0)return r;
      const owners=get(list[i+1]);
      if(!Array.isArray(owners)||!equal(owners,prior))fail('Die Zuordnung des Linktexts hat sich geändert.');
      const next=[...owners];
      for(const k of runs){
        if(next[k.mcid]!==e.row&&next[k.mcid]!=null)fail('Eine Lesemarkierung wird an anderer Stelle gebraucht.');
        while(next.length<=k.mcid)next.push(null);
        next[k.mcid]=k.link?tag:e.row;
      }
      const nums=[...list];nums[i+1]=next;found++;
      return {...a,'/Nums':nums};
    }
    if(!Array.isArray(branches)||list!==undefined)fail('Das Verzeichnis der Lesestruktur ist nicht lesbar.');
    const kids=branches.map(k=>walk(k,depth+1));
    return kids.every((k,i)=>k===branches[i])?r:{...a,'/Kids':kids};
  };
  // linkAnnotation copies the number tree and adds the annotation key; the
  // traversal above then redirects only this page's proven content owners.
  linkAnnotation(d,{...e,row:tag},at,allocate,null);
  const root=at(d.c.catalog['/StructTreeRoot']);
  root['/ParentTree']=retainTreeObjects(d,raw,walk(root['/ParentTree']),d.c.root['/ParentTree'],at);
  if(found!==1)fail('Der Linktext hat mehr als eine Elterntabelle oder keinen Eintrag.');
}
export function stageWideLink(e,enqueue){
  for(const t of e.targets.filter(t=>t.target)){
    enqueue(t.target,{kind:'remove',at:t.target.at});
    for(const r of t.items)enqueue(t.target,{kind:'add',from:r.at,through:r.at,
      mark:{tag:r.link?'/Link':r.tag,props:{'/MCID':r.mcid}}});
  }
}
export function widePagePreflight(d,raw,selected){
  const edits=selected.map(([a])=>a.edit).filter(linkEdit);
  if(!edits.length)return raw;
  const next={...raw};
  for(const e of edits){
    const key='obj:'+e.object, before=d.raw[key]?.value, value={...raw[key]?.value};
    if(before?.['/Subtype']!=='/Link'||before['/StructParent']!==undefined||!Number.isSafeInteger(value['/StructParent']))
      fail('Die Linkänderung berührt eine andere Seiteneigenschaft.');
    delete value['/StructParent'];next[key]={value};
  }
  return next;
}
