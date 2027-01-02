import {ordinaryTags} from './easy-entries.mjs';
import {canWriteNoteIds, isolated, locate, nodeText, roleFor} from './finding-repairs.mjs';
import {readString} from './language.mjs';
import {fail} from './pdf.mjs';

const containers=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const leaf=(n,page)=>n?.page===page&&!n.children.length&&!n.objects.length&&n.marks.length>0&&
  n.items.length===n.marks.length&&n.marks.every(m=>!m.artifact&&!m.children.length&&m.page===page&&
    m.events.length&&m.events.every(e=>e.kind==='text'&&!e.clipped&&e.box&&e.text));
const marker=n=>nodeText(n).match(/^(?:\[([1-9]\d{0,3})\]|\(([1-9]\d{0,3})\)|([1-9]\d{0,3}))$/)?.slice(1).find(Boolean);
const opening=n=>nodeText(n).match(/^(?:\[([1-9]\d{0,3})\]|\(([1-9]\d{0,3})\)|([1-9]\d{0,3})[.)]?)\s+\S/)?.slice(1).find(Boolean);
const height=b=>b[3]-b[1];
function raised(n){
  if(n.parent?.role!=='/P'||!leaf(n,n.page)||n.marks.length!==1||n.marks[0].events.length!==1)return false;
  const i=n.parent.items.indexOf(n), before=n.parent.items[i-1];
  const x=(before?.events??before?.marks?.at(-1)?.events)?.at(-1);
  if(x?.kind!=='text'||x.clipped||!x.box||!x.text?.trim())return false;
  const a=x.box,b=n.box,h=height(a);
  return h>0&&height(b)>0&&height(b)<.92*h&&b[1]-a[1]>.12*h&&b[1]-a[1]<.8*h&&
    Math.abs(b[0]-a[2])<.45*h;
}

export function referenceAction(d,f){
  if(!['19-001','19-002','19-003'].includes(f.condition)||!ordinaryTags(d))return null;
  const hit=locate(d,f);
  if(!hit?.box||!leaf(hit.n,f.page))return null;
  const {n,box}=hit, {c}=d;
  const byPage=c.nodes.filter(x=>x.page===n.page);
  const noIndex=c.root['/IDTree']===undefined;
  const target=f.condition==='19-002'?'/Reference':'/Note';
  if(Object.hasOwn(c.get(c.root['/RoleMap'])??{},target))return null;
  const base={condition:f.condition,object:n.ref,page:n.page,box,anchor:'note:'+n.ref,kind:'clear',ask:null,
    certainty:'Die Stelle ist bestimmt. Ob der Hinweis stimmt, entscheiden Sie.'};
  if(f.condition==='19-003'&&n.role==='/Note'&&n.dict['/ID']===undefined&&noIndex&&
    (d.fileChecks.findings.some(x=>x.condition==='19-004')||!canWriteNoteIds(d)))
    return {...base,title:'Soll diese Anmerkung eine eigene Kennung erhalten?',before:'Die Anmerkung hat keine Kennung.',
      after:'Die Anmerkung erhält eine neue, freie Kennung.',change:'Andere Kennungen und Verweise bleiben unverändert.',
      edit:{op:'note-structure',mode:'fresh-id',object:n.ref}};
  if(f.condition==='19-002'&&n.role==='/Span'&&marker(n)&&raised(n)){
    const notes=byPage.filter(x=>x.role==='/Note'&&leaf(x,n.page)&&opening(x)===marker(n)&&x.box[3]<n.box[1]);
    if(notes.length===1)
      return {...base,title:'Soll die hochgestellte Zahl als Verweis gelesen werden?',before:'Die Zahl ist als gewöhnlicher Textteil gekennzeichnet.',
        after:'Die Zahl wird als Verweis gelesen.',change:'Nur die Kennzeichnung ändert sich. Es wird kein Sprungziel angelegt.',
        edit:{op:'role',role:'/Reference',object:n.ref}};
  }
  if(f.condition==='19-001'&&n.role==='/P'&&(noIndex||canWriteNoteIds(d))&&n.dict['/ID']===undefined&&containers.has(n.parent?.role)&&opening(n)){
    const refs=byPage.filter(x=>x.role==='/Reference'&&marker(x)===opening(n)&&x.box?.[1]>n.box[3]&&raised(x));
    const peers=n.parent.children.filter(x=>x.page===n.page&&x.box&&['/P','/Note'].includes(x.role));
    if(refs.length>1||refs.length===1&&peers.filter(x=>opening(x)===opening(n)).length>1)
      return {blocked:true,reason:'Ordnen Sie im Ausgangsprogramm die Verweiszahl der richtigen Anmerkung zu und exportieren Sie neu.'};
    if(refs.length===1&&peers.filter(x=>opening(x)===opening(n)).length===1&&
      peers.every(x=>x===n||x.box[1]>n.box[3])&&isolated(d,refs[0]))
      return {...base,title:'Soll der Text zur hochgestellten Zahl als Anmerkung gelesen werden?',before:'Die Anmerkung ist als gewöhnlicher Absatz gekennzeichnet.',
        after:'Der Absatz wird als Anmerkung mit eigener Kennung gelesen.',change:'Der Text und seine Position bleiben unverändert.',
        edit:{op:'note-structure',mode:'fresh-note',object:n.ref}};
  }
  return null;
}

export function writeReference(d,raw,e,at){
  if(!['fresh-id','fresh-note'].includes(e.mode)||d.c.root['/IDTree']!==undefined&&!canWriteNoteIds(d))
    fail('Die Kennung lässt sich nicht getrennt ergänzen.');
  const obj=at(e.object), n=d.c.nodes.find(x=>x.ref===e.object);
  if(obj['/ID']!==undefined||n?.role!==(e.mode==='fresh-note'?'/P':'/Note'))fail('Die Anmerkung ist nicht mehr eindeutig.');
  // Reserve existing IDs and string-valued pointers, including raw hex spellings.
  const taken=new Set();
  function collect(v){
    if(typeof v==='string'){
      if(v.startsWith('u:'))taken.add(v.slice(2));
      else if(v.startsWith('b:')){
        const b=Buffer.from(v.slice(2),'hex');
        taken.add(b.toString('latin1'));
        if(b[0]===254&&b[1]===255) taken.add(Buffer.from(b.subarray(2,b.length-b.length%2)).swap16().toString('utf16le'));
        if(b[0]===255&&b[1]===254) taken.add(b.subarray(2).toString('utf16le'));
        if(b[0]===239&&b[1]===187&&b[2]===191) taken.add(b.subarray(3).toString('utf8'));
      }
    }else if(v&&typeof v==='object')for(const x of Object.values(v))collect(x);
  }
  for(const entry of Object.values(raw))collect(entry.value??entry.stream?.dict);
  // The paint event is unchanged by tag moves, earlier ID insertions and qpdf renumbering.
  const first=n.marks[0].events[0].order;
  const base='notiz-'+n.page+'-'+first;
  let suffix=1,id=base;
  while(taken.has(id))id=base+'-'+suffix++;
  obj['/ID']='u:'+id;
  if(e.mode==='fresh-note')obj['/S']=roleFor(d,n,'/Note');
  const tree=at(d.c.catalog['/StructTreeRoot']), present=tree['/IDTree'];
  if(present!==undefined){
    const names=d.c.get(present)?.['/Names'];
    if(!Array.isArray(names))fail('Das Verzeichnis der Kennungen ist nicht eindeutig.');
    const i=names.findIndex((key,j)=>j%2===0&&readString(d,key)>id);
    const next=[...names];
    next.splice(i<0?next.length:i,0,obj['/ID'],e.object);
    tree['/IDTree']={'/Names':next};
  }
}
