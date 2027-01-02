import {standard} from '../pdf-last-rules/lib/pdf.mjs';
import {headingLevel, isolated, locate, nodeText, skipNodes} from './finding-repairs.mjs';
import {dict, fail, ref} from './pdf.mjs';
import {outline, outside, overlap, picture, ready} from './page-repairs.mjs';
import {referenceCount} from './page-proof.mjs';

const blocks=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const words=new Map([['Absatz','/P'],['Textteil','/Span'],['Zitat','/BlockQuote'],['Abschnitt','/Sect'],['Legende','/Caption'],
  ...Array.from({length:6},(_,i)=>['Überschrift '+(i+1),'/H'+(i+1)])]);
export const wideRoleAnswer=role=>[...words].find(([,candidate])=>candidate===role)?.[0]??null;
const excerpt=n=>nodeText(n).slice(0,125);
const readable=(d,n)=>n.ref&&isolated(d,n)&&n.page&&n.box&&n.marks.length&&!n.children.length&&
  !n.objects.length&&n.marks.every(m=>m.page===n.page&&!m.artifact&&!m.children.length&&
    m.events.length&&m.events.every(e=>e.kind==='text'&&!e.clipped&&!e.invisible&&e.text?.trim()))&&excerpt(n);
const styles=n=>new Set(n.marks.flatMap(m=>m.events.map(e=>JSON.stringify([e.size,e.bold]))));
const classOK=(a,b)=>{const x=styles(a),y=styles(b);return x.size===1&&y.size===1&&[...x][0]===[...y][0];};
const val=d=>d.c.get(d.c.root['/RoleMap']);
const lineCount=n=>new Set(n.marks.flatMap(m=>m.events.map(e=>e.box?.[1]))).size;
function validLevels(d, override){
  const before=new Set(skipNodes(d.c.nodes));
  return !skipNodes(d.c.nodes,n=>override(n)??n.role).some(n=>!before.has(n)||override(n));
}
function reviewHeading(d,f,hit){
  const {n,box}=hit, at=d.c.nodes.indexOf(n), level=headingLevel(n.role);
  if(level<2||!readable(d,n)||!blocks.has(n.parent?.role))return null;
  const nearby=[d.c.nodes.slice(0,at).findLast(k=>headingLevel(k.role)),d.c.nodes.slice(at+1).find(k=>headingLevel(k.role))]
    .filter(k=>k?.page===n.page&&readable(d,k));
  const actualSkip=skipNodes(d.c.nodes).includes(n);
  const similar=nearby.filter(k=>headingLevel(k.role)===level-1&&classOK(n,k)&&
    (k.parent===n.parent||k.parent?.parent===n.parent?.parent));
  if(!actualSkip&&!similar.length)return null;
  const options=Array.from({length:6},(_,i)=>i+1).filter(i=>i!==level&&!Object.hasOwn(val(d)??{},'/H'+i)&&
    validLevels(d,k=>k===n?'/H'+i:null)).map(String);
  if(!options.length)return null;
  return {...outline(d,f,{object:n.ref,box,area:'breiten-ebene:'+n.ref,
    title:'Welche Überschriftenebene soll «'+excerpt(n)+'» haben?',
    before:'Die bisherige Ebene ist '+level+'.',after:'Die Überschrift erhält nur die von Ihnen gewählte Ebene.',
    ask:'Überschriftenebene',options,edit:{op:'heading',object:n.ref},
    change:'Text, Gestaltung und sichtbare Position bleiben gleich.'}),
    context:nearby.map(k=>'Ebene '+headingLevel(k.role)+': «'+excerpt(k)+'»').join('; ')};
}

function mapUses(d,key){
  const map=val(d);
  if(!dict(map)||!Object.hasOwn(map,key)||standard.has(key)||!standard.has(d.c.get(map[key]))||key==='/Artifact'||
     Object.entries(map).some(([k,v])=>k!==key&&d.c.get(v)===key))return null;
  const items=d.c.nodes.filter(n=>n.rawRole===key), byDict=new Set(items.map(n=>n.dict));
  const inlinePath=(n,e)=>e.kind==='path'&&e.box&&(
    n.role==='/Link'&&e.paint==='S'||n.role==='/Span'&&!n.children.length&&
      ['f','f*','F','s','S','b','B','b*','B*'].includes(e.paint));
  const contents=(n,page,top=false)=>n.page===page&&
    (top?!n.objects.length:n.objects.every(o=>n.role==='/Link'&&o.page===page&&o.dict?.['/Subtype']==='/Link'))&&
    n.marks.every(m=>m.page===page&&!m.artifact&&!m.children.length&&
    m.events.every(e=>!e.clipped&&!e.invisible&&(e.kind==='text'||!top&&inlinePath(n,e))))&&
    n.children.every(k=>['/Span','/Link','/Reference','/Annot'].includes(k.role)&&isolated(d,k)&&contents(k,page));
  if(!items.length||items.length>150||items.some(n=>!isolated(d,n)||!n.box||!n.page||
      !contents(n,n.page,true)||!excerpt(n)||n.dict['/NS']!==undefined)||
     Object.values(d.raw).some(e=>e.value?.['/Type']==='/StructElem'&&d.c.get(e.value?.['/S'])===key&&!byDict.has(e.value)))
    return null;
  return items;
}
function validRole(d,items,role){
  const map=val(d);
  if(!standard.has(role)||Object.hasOwn(map,role)||items.some(n=>n.role===role))return false;
  if(role==='/Span')return items.every(n=>n.parent?.role==='/P'||n.parent?.role==='/Span');
  if(role==='/Caption')return items.every(n=>{
    const p=n.parent;
    if(!p||!readable(d,n)||lineCount(n)>3||!isolated(d,p))return false;
    if(['/Table','/Figure'].includes(p?.role))
      return (p.children[0]===n||p.children.at(-1)===n)&&
        !p.children.some(k=>k!==n&&(k.role==='/Caption'||items.includes(k)));
    if(!blocks.has(p?.role)||!caption.test(excerpt(n)))return false;
    const i=p.children.indexOf(n), choices=[p.children[i-1],p.children[i+1]].filter(k=>captionNear(d,n,k));
    return choices.length===1;
  });
  if(!items.every(n=>blocks.has(n.parent?.role)))return false;
  if(!headingLevel(role))return true;
  if(items.some(n=>!readable(d,n)||lineCount(n)>3))return false;
  const set=new Set(items);
  return validLevels(d,n=>set.has(n)?role:null);
}
function reviewMap(d,f,hit){
  const map=val(d), root=d.c.catalog['/StructTreeRoot'], mapRef=d.c.root['/RoleMap'];
  if(!dict(map)||!ref(root)||d.c.issues.length)return null;
  const key=hit?.n.rawRole??(f.place.object===root||f.place.object===mapRef?f.place.anchor:null);
  if(!key)return null;
  const items=mapUses(d,key);
  if(!items)return null;
  // A finding tied to just one tag does not authorise a global map edit.
  // Leave the existing local repair in place unless this map has several
  // witnessed uses or the review explicitly points to the map entry.
  if(hit&&items.length===1)return null;
  const n=hit?.n??items.find(k=>k.page===f.page);
  if(!n||!items.includes(n)||n.page!==f.page)return null;
  const box=picture(d.c.pages[f.page-1],n.box);
  if(!box||f.place.box&&!overlap(f.place.box,box))return null;
  const options=[...words].filter(([,role])=>validRole(d,items,role)).map(([word])=>word);
  if(!options.length)return null;
  return {...outline(d,f,{object:hit?.n.ref??(ref(mapRef)?mapRef:root),box,area:'breiten-rolle:'+key,
    title:'Welche Funktion hat die Kennzeichnung '+key.slice(1)+'?',
    before:'Die Zuordnung lautet '+n.role.slice(1)+' und gilt an '+items.length+' Stelle(n).',
    after:'Alle gezeigten Verwendungen erhalten die gewählte Funktion. Andere Zuordnungen bleiben unverändert.',
    ask:'Funktion',options,edit:{op:'map',remove:[],set:key,wideRoles:true},
    change:'Nur die gemeinsame Rollen-Zuordnung ändert sich.'}),
    context:items.slice(0,5).map(k=>'Seite '+k.page+': «'+excerpt(k)+'»').join('; ')};
}
export function writeWideRole(d,key,answer,at){
  const role=[...words].find(([label])=>label.toLocaleLowerCase('de-CH')===answer.toLocaleLowerCase('de-CH'))?.[1];
  const items=mapUses(d,key);
  if(!items||!validRole(d,items,role))fail('Die gewählte Funktion passt nicht zu allen Verwendungen dieser Kennzeichnung.');
  const root=d.c.catalog['/StructTreeRoot'], r=d.c.root['/RoleMap'];
  if(!ref(r)){
    at(root)['/RoleMap']={...val(d),[key]:role};
  }else{
    if(referenceCount(d.raw,r)!==1)fail('Die Rollen-Zuordnung wird an anderer Stelle mitverwendet.');
    at(r)[key]=role;
  }
}

const caption=/^(?:fig(?:ure|ura)?\.?|abb(?:ildung)?\.?|ill(?:ustration|ustrazione)?\.?)\s+(?:\d{1,4}[a-z]?|[ivxlcdm]{1,6})\s*[:.\-–—]\s*\S/iu;
function captionNear(d,n,k){
  const [x,y,z,t]=n.box, h=t-y;
  if(k?.role!=='/Figure'||k.page!==n.page||!k.box||!isolated(d,k))return false;
  const b=k===n.parent?k.marks.flatMap(m=>m.events.map(e=>e.box).filter(Boolean)): [k.box];
  if(!b.length)return false;
  const q=[Math.min(...b.map(x=>x[0])),Math.min(...b.map(x=>x[1])),
    Math.max(...b.map(x=>x[2])),Math.max(...b.map(x=>x[3]))];
  const shared=Math.min(z,q[2])-Math.max(x,q[0]);
  const gap=y>=q[3]?y-q[3]:q[1]>=t?q[1]-t:Infinity;
  return shared>=.60*Math.min(z-x,q[2]-q[0])&&gap<=2*h&&
    !k.children.some(e=>e!==n&&e.role==='/Caption');
}
function reviewCaption(d,f,{n,box}){
  if(n.role!=='/P'||!readable(d,n)||!caption.test(excerpt(n))||Object.hasOwn(val(d)??{},'/Caption'))return null;
  const i=n.parent?.children.indexOf(n)??-1, candidates=[n.parent,n.parent?.children[i-1],n.parent?.children[i+1]]
    .filter(k=>captionNear(d,n,k));
  if(candidates.length!==1)return candidates.length?outside('Mehr als eine Abbildung steht nahe bei dieser Legende.'):null;
  return outline(d,f,{object:n.ref,box,area:'breiten-legende:'+n.ref,title:'Ist «'+excerpt(n)+'» die Legende der benachbarten Abbildung?',
    before:'Die Zeile ist als gewöhnlicher Absatz markiert.',after:'Die Zeile wird als Legende gelesen und behält ihre Position.',
    change:'Kein Wort und keine sichtbare Position ändern sich.',edit:{op:'role',object:n.ref,role:'/Caption'}});
}
export function proposeWideRoles(d,f){
  if(!['14-003','02-002','13-003'].includes(f.condition)||!ready(d)||!f.page||!f.place.object)return null;
  const hit=locate(d,f);
  if(f.condition==='02-002')return reviewMap(d,f,hit);
  if(!hit?.box)return null;
  return f.condition==='14-003'?reviewHeading(d,f,hit):reviewCaption(d,f,hit);
}
