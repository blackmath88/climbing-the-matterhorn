import {PDF} from '../pdf-last-rules/lib/pdf.mjs';
import {pdfArrayValue, pdfDictValue} from '../pdf-last-rules/lib/syntax.mjs';
import {readFileSync} from 'node:fs';
import {inbound} from './easy-entries.mjs';
import {isolated, locate, nodeText} from './finding-repairs.mjs';
import {readString} from './language.mjs';
import {dict, fail, list, ref} from './pdf.mjs';
import {referenceCount} from './page-proof.mjs';
import {keepWords} from './page-figure.mjs';
import {outline, overlap, picture, ready} from './page-repairs.mjs';
import {looksLikePlaceholder, titleSlot} from './title.mjs';

const syntax=/^[A-Za-z0-9._-]{1,120}$/u;
const lexical=(a,b)=>a<b?-1:a>b?1:0;
const read=(d,v)=>readString(d,v);
function idState(d,n){
  const {c}=d, root=c.catalog['/StructTreeRoot'], r=c.root['/IDTree'], tree=c.get(r);
  if(!ref(root)||r!==undefined&&(!dict(tree)||Object.keys(tree).some(k=>!['/Names','/Limits'].includes(k))||
     ref(r)&&referenceCount(d.raw,r)!==1))return null;
  const all=c.nodes.filter(k=>k.dict['/ID']!==undefined);
  const active=new Map(all.map(k=>[k.ref,{id:read(d,k.dict['/ID']),n:k}]));
  if(active.size!==all.length||all.some(k=>!k.ref||!syntax.test(active.get(k.ref).id)))return null;
  const raws=Object.values(d.raw).filter(o=>o.value?.['/Type']==='/StructElem'&&o.value['/ID']!==undefined);
  if(raws.some(o=>!all.some(k=>k.dict===o.value)))return null;
  const id=active.get(n.ref)?.id;
  const twins=all.filter(k=>read(d,k.dict['/ID'])===id);
  if(!id||twins.length!==2)return null;
  const other=twins.find(k=>k!==n);
  const unique=new Set(all.filter(k=>k!==n).map(k=>read(d,k.dict['/ID'])));
  if(unique.size!==all.length-1)return null;
  const pdf=new PDF(readFileSync(d.file)), elements=new Map(pdf.elements().map(e=>[pdf.id(e.raw),e]));
  for(const [r,{id}] of active){
    const e=elements.get(r);
    if(!e||pdf.byteID(e)!==Buffer.from(id,'ascii').toString('hex'))return null;
  }
  let stale=null, indexed=0;
  if(tree){
    const handle=v=>ref(v)?pdf.rawToken(v):v;
    const treeObj=handle(pdfDictValue(pdf.rawToken(root),'/IDTree'));
    const raw=handle(pdfDictValue(treeObj,'/Names')), names=c.get(tree['/Names']);
    if(!Array.isArray(names)||names.length%2||names.length!==all.length*2||
       ref(tree['/Names'])&&referenceCount(d.raw,tree['/Names'])!==1)return null;
    const pointers=new Set();
    let prev='';
    for(let i=0;i<names.length;i+=2){
      const key=read(d,names[i]), pointer=names[i+1], tag=active.get(pointer);
      const bytes=handle(pdfArrayValue(raw,i));
      if(!syntax.test(key)||!Buffer.isBuffer(bytes)||bytes.toString('hex')!==Buffer.from(key,'ascii').toString('hex')||
         prev>key||!tag||pointers.has(pointer))return null;
      if(tag.id!==key){
        if(pointer!==n.ref||unique.has(key)||stale)return null;
        stale=key;
      }
      if(pointer===n.ref)indexed++;
      prev=key;pointers.add(pointer);
    }
    if(tree['/Limits']!==undefined){
      const limits=c.get(tree['/Limits']);
      if(!Array.isArray(limits)||limits.length!==2||read(d,limits[0])!==read(d,names[0])||
         read(d,limits[1])!==read(d,names.at(-2)))return null;
    }
  }
  // isolated() normally rejects a stale IDTree name. For this one deliberate
  // inconsistency, prove the exact inbound references independently.
  const p=n.parent?.dict??c.root, parent=n.parent?.ref??root, ks=list(c.get(p['/K']));
  if(n.dict['/P']!==parent||ks.filter(k=>k===n.ref).length!==1||n.objects.length||
     n.children.some(k=>k.dict['/P']!==n.ref)||n.dict['/NS']!==undefined)return null;
  let known=1+indexed+n.children.length;
  for(const [key,value] of c.parentTree){
    const owners=c.get(value);
    if(!Array.isArray(owners)){if(value===n.ref)return null;continue;}
    const m=n.marks.filter(m=>c.get(m.scope)?.['/StructParents']===key);
    for(const [i,r] of owners.entries())if(r===n.ref){
      if(m.filter(k=>k.mcid===i).length!==1)return null;
      known++;
    }
    if(m.some(k=>owners[k.mcid]!==n.ref))return null;
  }
  if(inbound(d,n.ref)!==known)return null;
  // Named references to an ambiguous ID cannot be assigned by guesswork.
  // Existing table Headers can safely keep the ID of the surviving TH.
  const external=new Set([id,...(stale?[stale]:[])]), nameSlots=new Set([tree,c.get(tree?.['/Names']),c.get(tree?.['/Limits'])]);
  function conflict(v,k=null){
    if(nameSlots.has(v)||k==='/ID')return false;
    if(Array.isArray(v)){
      if(k==='/Headers'&&other.role==='/TH')return v.some(x=>stale&&read(d,x)===stale);
      return v.some(x=>conflict(x,k));
    }
    if(dict(v))return Object.entries(v).some(([a,b])=>conflict(b,a));
    return typeof v==='string'&&/^[ub]:/u.test(v)&&external.has(read(d,v));
  }
  if(Object.values(d.raw).some(o=>conflict(o.value??o.stream?.dict)))return null;
  return {r,root,tree,active,id,unique,stale};
}

function noteEntry(d,f){
  const p=d.c.pages[f.page-1], n=d.c.nodes.find(x=>x.ref===f.place.object);
  if(!p||n?.role!=='/Note'||!n.box||n.page!==f.page||!nodeText(n))return null;
  const box=picture(p,n.box);
  if(!box||f.place.box&&!overlap(box,f.place.box))return null;
  let state;
  try {state=idState(d,n);}catch{return null;}
  if(!state)return null;
  return outline(d,f,{object:n.ref,box,area:'breiten-kennung:'+n.ref,
    title:'Welche eindeutige Kennung soll diese Anmerkung erhalten?',
    before:'«'+nodeText(n).slice(0,115)+'» teilt die Kennung «'+state.id+'» mit einem anderen Element.',
    after:'Nur diese Anmerkung erhält eine freie Kennung. Das Verzeichnis und die übrigen Kennungen bleiben eindeutig.',
    ask:'Neue Kennung (Buchstaben, Ziffern, Punkt, Unterstrich oder Bindestrich)',
    change:'Sichtbarer Text und Sprungziele werden nicht umgeschrieben.',edit:{op:'grid-note-id',object:n.ref}});
}
export function writeWideNoteId(d,e,value,at){
  const node=d.c.nodes.find(n=>n.ref===e.object), state=node&&idState(d,node);
  if(!state||!syntax.test(value)||state.unique.has(value)||value===state.id)
    fail('Die Kennung ist nicht eindeutig oder enthält ein ungeeignetes Zeichen.');
  const {r,root,tree,active}=state;
  const pairs=[...active].map(([obj,k])=>[obj===node.ref?value:k.id,obj]).sort(([a],[b])=>lexical(a,b));
  const key=value=>'u:'+value;
  const names=pairs.flatMap(([id,ref])=>[key(id),ref]);
  at(node.ref)['/ID']=key(value);
  const out=ref(r)?at(r):{...tree};
  out['/Names']=names;
  if(out['/Limits']!==undefined)out['/Limits']=[names[0],names.at(-2)];
  if(!ref(r))at(root)['/IDTree']=out;
}

const printable=(d,n)=>d.c.attributes(n).filter(a=>d.c.get(a['/O'])==='/PrintField');
function printLayout(d,n){
  if(n?.role!=='/Form'||n.objects.length||n.children.length||!n.marks.length||n.items.length!==n.marks.length||
     !isolated(d,n)||n.dict['/ActualText']!==undefined||n.dict['/Alt']!==undefined||
     n.marks.some(m=>m.artifact||m.children.length||m.page!==n.page))return false;
  const events=n.marks.flatMap(m=>m.events);
  if(!events.length||events.some(e=>!e.box||e.clipped||e.invisible||!['path','text'].includes(e.kind)))return false;
  const text=events.filter(e=>e.kind==='text'), paths=events.filter(e=>e.kind==='path');
  if(!text.length||paths.length!==1||!/:\s*$/u.test(nodeText(n)))return false;
  const [ink]=paths,[x,y,z,t]=ink.box, h=Math.max(...text.map(e=>e.box[3]-e.box[1]));
  const right=Math.max(...text.map(e=>e.box[2]));
  const labelY=text[0].box[1];
  return ink.paint==='S'&&z-x>3*h&&t-y<2.2*h&&x>=right-.10*h&&x-right<2.5*h&&
    y<=labelY+h&&t>=labelY-h;
}
function printEntry(d,f,hit){
  const n=hit.n;
  if(!printLayout(d,n)||printable(d,n).length||n.dict['/R']!==undefined||n.dict['/C']!==undefined)return null;
  const peers=n.parent?.children.filter(k=>k!==n&&k.role==='/Form'&&k.page===n.page&&printLayout(d,k)&&
    printable(d,k).length===1)??[];
  if(!peers.length||peers.some(k=>printable(d,k)[0]['/Role']!=='/tv'||!read(d,printable(d,k)[0]['/Desc']).trim()))return null;
  const current=d.c.get(n.dict['/A']);
  if(list(current).some(a=>!dict(d.c.get(a))))return null;
  return outline(d,f,{object:n.ref,box:hit.box,area:'breiten-druckfeld:'+n.ref,
    title:'Wie soll das gedruckte Textfeld «'+nodeText(n).slice(0,100)+'» beschrieben werden?',
    before:'Der sichtbare Schreibbereich ist als Feld gekennzeichnet, aber seine Druckfeldangaben fehlen.',
    after:'Das gedruckte Textfeld hat eine Kennzeichnung und Ihre Beschreibung.',
    ask:'Beschreibung des gedruckten Textfelds',edit:{op:'grid-print-field',object:n.ref},
    change:'Nur die Angaben für das Vorlesen ändern sich.'});
}
export function writeWidePrint(d,e,value,n){
  const node=d.c.nodes.find(k=>k.ref===e.object);
  if(!printLayout(d,node)||printable(d,node).length||!value?.trim())fail('Das gedruckte Textfeld ist nicht eindeutig.');
  const before=d.c.get(n['/A']), attr={'/O':'/PrintField','/Role':'/tv','/Desc':'u:'+value};
  n['/A']=before===undefined?attr:[...list(before),attr];
}

function titleEntry(d,f){
  const slot=titleSlot(d);
  if(!slot||f.place.object&&f.place.object!==slot.id||
     !looksLikePlaceholder(slot.title)&&!/^[\p{L}\d]+(?:[_-][\p{L}\d]+){1,6}[_-](?:v\d+|\d{6,})$/iu.test(slot.title))return null;
  return outline(d,f,{object:slot.id,box:null,area:'breiten-dateititel',title:'Wie lautet der Titel des Dokuments?',
    before:'Die bisherige Angabe «'+slot.title.slice(0,150)+'» hat die Form eines Dateinamens.',
    after:'Nur Ihr aussagekräftiger Dokumenttitel wird eingetragen.',
    ask:'Dokumenttitel',edit:{op:'title',object:slot.id},change:'Das Seitenbild und die übrigen Dokumentangaben bleiben gleich.'});
}

function tokens(s){
  const normal=s.normalize('NFKC').replace(/(?<=\d)[\u0020\u00a0\u202f'’](?=\d{3}(?:\D|$))/gu,'');
  return normal.match(/[\p{L}\p{M}]+|\d+(?:[.,]\d+)*|[+−\-×÷=:%°/]/gu)??[];
}
const compare=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function graphicEntry(d,f,hit){
  const {n,box}=hit,m=n.marks[0], alt=read(d,n.dict['/Alt']);
  if(n.role!=='/Figure'||n.children.length||n.objects.length||n.marks.length!==1||
     n.dict['/ActualText']!==undefined||m.artifact||m.children.length||m.actual||
     m.events.some(e=>!e.box||e.clipped||e.invisible)||!m.events.some(e=>['image','path'].includes(e.kind))||
     m.events.some(e=>e.kind==='text'&&(!e.exact||!e.text?.trim())))return null;
  for(let p=n.parent;p;p=p.parent)if(p.dict['/ActualText']!==undefined)return null;
  const visible=nodeText(n);
  if(!visible||visible.length>1800||!tokens(visible).length||alt&&
     !compare([...tokens(visible)].sort(),[...tokens(alt)].sort()))return null;
  return outline(d,f,{object:n.ref,box,area:'breiten-bildtext:'+n.ref,title:'Was steht auf dieser Abbildung?',
    before:'Sichtbarer Wortlaut: «'+visible.slice(0,180)+'».'+(alt?' Bisherige Beschreibung: «'+alt.slice(0,180)+'».':''),
    after:'Das Vorleseprogramm erhält genau den eingegebenen Wortlaut.',
    ask:'Vollständiger sichtbarer Text',
    edit:{op:'grid-actual',wideText:true,object:n.ref,visible,alt},
    change:'Erhalten Sie jedes Wort und jede Zahl. Geschützte Abstände und Schmuckpunkte dürfen sich unterscheiden.'});
}
export function writeWideActual(e,value,n){
  const seen=tokens(e.visible), answer=tokens(value);
  if(compare(seen,answer))keepWords(e.visible,value);
  else {
    // A pre-existing transcription may establish a different reading order,
    // but every visible token (including repeats and numeric punctuation)
    // must still be present, and no new token may be introduced.
    const intended=tokens(e.alt??'');
    const sortedSeen=[...seen].sort(),sortedAnswer=[...answer].sort();
    if(!e.alt||!compare(intended,answer)||!compare(sortedSeen,sortedAnswer))
      fail('Der eingegebene Wortlaut enthält nicht dieselben sichtbaren Wörter und Zahlen.');
    keepWords(sortedSeen.join(' '),sortedAnswer.join(' '));
  }
  if(e.alt&&!compare(tokens(e.alt),answer))fail('Die bisherige Beschreibung enthält eine andere Aussage.');
  n['/ActualText']='u:'+value;
  if(e.alt)delete n['/Alt'];
}

export function proposeWideEntry(d,f){
  if(!['19-004','24-001','06-004','13-008'].includes(f.condition)||!ready(d))return null;
  if(f.condition==='06-004')return titleEntry(d,f);
  if(!f.page||!f.place.object)return null;
  if(f.condition==='19-004')return noteEntry(d,f);
  const hit=locate(d,f);
  if(!hit?.box)return null;
  return f.condition==='24-001'?printEntry(d,f,hit):graphicEntry(d,f,hit);
}
