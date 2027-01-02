import {isDeepStrictEqual as equal} from 'node:util';
import {standard} from '../pdf-last-rules/lib/pdf.mjs';
import {xml} from '../pdf-last-rules/lib/xml.mjs';
import {entryCandidates, inbound, ordinaryTags} from './easy-entries.mjs';
import {readString} from './language.mjs';
import {looksLikePlaceholder} from './title.mjs';
import {dict, fail, hash, ref} from './pdf.mjs';

const dc='http://purl.org/dc/elements/1.1/';
const rdf='http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const show=s=>s.replace(/[\p{Cc}\p{Cf}]/gu,' ').trim().slice(0,200);
const name=v=>typeof v==='string'&&v.startsWith('/')&&v.length>1;
const escape=s=>s.replace(/[&<>]/gu,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
const titleNode=n=>n.uri===dc&&n.local==='title';
const valid=v=>standard.has(v)||/^\/H[1-6]$/u.test(v);
const admit=d=>ordinaryTags(d)&&ref(d.c.catalog['/StructTreeRoot']);
const maps=new WeakMap();

export function unusedMapEntries(d){
  if(maps.has(d))return maps.get(d);
  const found=scanUnused(d);
  maps.set(d,found);
  return found;
}
function scanUnused(d){
  if(!admit(d))return [];
  const {c}=d,mapRef=c.root['/RoleMap'],map=c.get(mapRef),root=c.catalog['/StructTreeRoot'];
  if(!dict(map)||ref(mapRef)&&inbound(d,mapRef)!==1)return [];
  const used=new Set(Object.values(map).map(x=>c.get(x)).filter(name));
  for(const n of c.nodes)used.add(n.rawRole);
  for(const m of c.marks)used.add(m.tag);
  function collect(v){
    if(Array.isArray(v)){for(const x of v)collect(x);return;}
    if(!dict(v))return;
    // Include detached elements, direct elements and indirect /S names.
    const role=c.get(v['/S']);
    if(name(role))used.add(role);
    for(const x of Object.values(v))collect(x);
  }
  for(const row of Object.values(d.raw))collect(row.value??row.stream?.dict);
  const object=ref(mapRef)?mapRef:root;
  return Object.keys(map).sort().flatMap(source=>{
    const target=c.get(map[source]);
    if(used.has(source)||valid(source)||!name(target)||valid(target)||Object.hasOwn(map,target))return [];
    return [{condition:'02-001',object,page:1,box:null,anchor:'note-map:'+hash(source).slice(0,20),kind:'clear',ask:null,
      title:'Soll die unbenutzte Zuordnung für «'+show(source.slice(1))+'» entfernt werden?',
      before:'Die Zuordnung verweist auf eine unbekannte Kennzeichnung und wird nicht verwendet.',
      after:'Nur diese unbenutzte Zuordnung fehlt danach.',
      change:'Alle verwendeten Kennzeichnungen und der sichtbare Inhalt bleiben gleich.',
      certainty:'Weder eine Stelle im Dokument noch eine andere Zuordnung verwendet diesen Eintrag.',
      edit:{op:'note-entry',mode:'map',object:root,source}}];
  });
}
export function mapFindings(d){
  return unusedMapEntries(d).map(a=>({id:a.anchor,condition:a.condition,page:1,place:{object:a.object,anchor:a.anchor,box:null},
    label:'Unbenutzte Zuordnung endet bei unbekannter Kennzeichnung',meaning:'Die Zuordnung wird von keiner anderen Kennzeichnung verwendet.',evidence:[]}));
}

function entryTitle(d){
  const id=d.c.catalog['/Metadata'],s=d.raw['obj:'+id]?.stream;
  if(!ref(id)||inbound(d,id)!==1||s?.dict?.['/Type']!=='/Metadata'||s.dict['/Subtype']!=='/XML'||
    s.dict['/Filter']||!s.data||s.data.length>2_000_000)return null;
  try{
    const bytes=Buffer.from(s.data,'base64'),source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes), tree=xml(bytes);
    if(/<\?xpacket\s+end\s*=\s*['"]r['"]/iu.test(source)||!Buffer.from(source).equals(bytes))return null;
    const isRdf=n=>n.uri===rdf&&n.local==='RDF';
    const top=isRdf(tree)?[tree]:tree.uri==='adobe:ns:meta/'&&tree.local==='xmpmeta'?tree.children.filter(isRdf):[];
    if(top.length!==1)return null;
    const possible=[];let title=false;
    function walk(n,p,path){
      if(titleNode(n)||n.attrs.some(titleNode))title=true;
      if(n.uri===rdf&&n.local==='Description'&&p===top[0]&&
        n.attrs.some(a=>a.uri===rdf&&a.local==='about'&&a.value==='')&&
        (n.children.some(k=>k.uri===dc)||n.attrs.some(k=>k.uri===dc)))possible.push({n,path});
      n.children.forEach((x,i)=>walk(x,n,[...path,i]));
    }
    walk(tree,null,[]);
    if(title||possible.length!==1)return null;
    const {n,path}=possible[0], prefix=uri=>[...n.ns].find(([k,v])=>k&&v===uri)?.[0];
    const dp=prefix(dc),rp=prefix(rdf);
    if(!dp||!rp)return null;
    const q=n.qname.replace(/[.*+?^${}()|[\]\\]/gu,'\\$&'), locations=[];
    for(const m of source.matchAll(new RegExp('</'+q+'[\\t\\r\\n ]*>|<'+q+'(?=[\\t\\r\\n /])(?:[^"\'<>]|"[^"]*"|\'[^\']*\')*?/>','gu'))){
      if(locations.length>=64)return null;
      locations.push({at:m.index,token:m[0]});
    }
    if(!locations.length)return null;
    return {id,tree,path,name:n.qname,source,locations,dp,rp};
  }catch{return null;}
}
function insertTitle(m,title){
  const mark='<'+m.dp+':title><'+m.rp+':Alt><'+m.rp+':li xml:lang="x-default">'+escape(title)+
    '</'+m.rp+':li></'+m.rp+':Alt></'+m.dp+':title>', changes=[];
  for(const {at,token} of m.locations){
    const replacement=token.startsWith('</')?mark+token:token.slice(0,-2)+'>'+mark+'</'+m.name+'>';
    const bytes=Buffer.from(m.source.slice(0,at)+replacement+m.source.slice(at+token.length));
    try{
      const after=xml(bytes), desc=m.path.reduce((n,j)=>n?.children[j],after), item=desc?.children.at(-1), alt=item?.children[0], li=alt?.children[0];
      if(!item||!titleNode(item)||item.children.length!==1||alt?.uri!==rdf||alt.local!=='Alt'||alt.children.length!==1||
        li?.uri!==rdf||li.local!=='li'||li.text!==title||!li.attrs.some(a=>a.local==='lang'&&a.value==='x-default'))continue;
      desc.children.pop();
      if(equal(after,m.tree))changes.push(bytes);
    }catch{/* No safe XML insertion at this lexical position. */}
    if(changes.length>1)return null;
  }
  return changes[0]??null;
}
export function splitTitleAction(d){
  if(!admit(d)||entryCandidates(d,'06-003').length)return null;
  const m=entryTitle(d);
  if(!m||!insertTitle(m,'Titel'))return null;
  const candidate=readString(d,d.c.get(d.raw.trailer.value['/Info'])?.['/Title']).trim();
  const title=candidate&&candidate===show(candidate)&&!looksLikePlaceholder(candidate)?candidate:null;
  return {condition:'06-003',object:m.id,page:1,box:null,anchor:'note-title',kind:title?'clear':'word',ask:title?null:'Titel',
    title:title?'Soll der vorhandene Dokumenttitel übernommen werden?':'Welchen Titel soll das Dokument haben?',
    before:'In den XMP-Dokumentangaben fehlt der Titel.',after:title?'Der Titel lautet «'+title+'».':'Ihr Titel wird in den Dokumentangaben gespeichert.',
    change:'Nur der Titel wird ergänzt. Andere Dokumentangaben und die Seiten bleiben unverändert.',
    certainty:'Die Stelle für den Titel lässt sich in den Dokumentangaben eindeutig bestimmen.',
    edit:{op:'note-entry',mode:'xmp-title',object:m.id,title}};
}
export function extendedEntryAction(d,f){
  if(f.condition==='02-001'){
    const found=unusedMapEntries(d).filter(a=>(!f.page||a.page===f.page)&&(!f.place.object||
      a.object===f.place.object||a.edit.object===f.place.object)&&
      (!f.place.anchor||!f.place.anchor.startsWith('note-map:')||a.anchor===f.place.anchor));
    return found.length===1?found[0]:null;
  }
  if(f.condition==='06-003'){
    const a=splitTitleAction(d);
    return a&&(!f.place.object||f.place.object===a.object)?a:null;
  }
  return null;
}
export function writeExtendedEntry(d,raw,e,value,at){
  if(e.mode==='map'){
    if(!unusedMapEntries(d).some(a=>a.edit.source===e.source))fail('Die Zuordnung wird verwendet oder ist nicht eindeutig.');
    const root=at(e.object), active={...d.c.get(root['/RoleMap'])};
    if(!Object.hasOwn(active,e.source))fail('Die Zuordnung steht nicht mehr an der gezeigten Stelle.');
    delete active[e.source];
    root['/RoleMap']=active;
  }else if(e.mode==='xmp-title'){
    const m=entryTitle(d), title=e.title??value;
    if(!title||looksLikePlaceholder(title))fail('Geben Sie einen aussagekräftigen Titel ein.');
    const fixed=m?.id===e.object?insertTitle(m,title):null;
    if(!fixed)fail('Der Titel lässt sich nicht getrennt von den übrigen Dokumentangaben ergänzen.');
    raw['obj:'+e.object].stream.data=fixed.toString('base64');
  }else fail('Unbekannte Änderung der Dokumentangaben.');
}
