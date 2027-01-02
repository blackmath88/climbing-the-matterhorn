import {pageBox} from '../pdf-guide/reader.mjs';
import {PDF} from '../pdf-last-rules/lib/pdf.mjs';
import {pdfArrayValue, pdfDictValue} from '../pdf-last-rules/lib/syntax.mjs';
import {readFileSync} from 'node:fs';
import {dict, fail, list, ref} from './pdf.mjs';
import {effectiveLang, languageCode, languageMetadata, readString} from './language.mjs';

export const headingLevel = role => /^\/H[1-6]$/.test(role) ? Number(role[2]) : 0;
const clean = s => String(s??'').replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/gu,' ').trim();
const excerpt = s => clean(s).slice(0,200);
const tags = new Set(['/Document','/Part','/Art','/Sect','/Div']);
const words = n => headingLevel(n.role)?'Überschrift '+headingLevel(n.role):'Absatz';
const markText = m => clean(m.events.map(e=>e.text??'').join(' '));
const textMark = m => !m.artifact&&!m.children.length&&m.events.length>0&&
  m.events.every(e=>e.kind==='text'&&!e.clipped&&e.text);
const noArtifactAncestor=(d,m)=>!d.c.pages[m.page-1].marks.some(p=>p.artifact&&nested(p,m));
const nested=(a,m)=>a.children.some(x=>x===m||nested(x,m));
const samePage=(n,page)=>n.page===page&&n.marks.every(m=>m.page===page)&&
  n.objects.every(m=>m.page===page)&&n.children.every(k=>samePage(k,page));

export function nodeText(n) {
  return clean(n.items.flatMap(x=>x.items?[nodeText(x)]:
    (x.events??[]).filter(e=>e.kind==='text'&&!e.clipped).map(e=>e.text??'')).join(' '));
}

// Only known structural references may point at a tag being changed.
export function isolated(d,n) {
  const {c}=d, parent=n.parent?.dict??c.root, parentRef=n.parent?.ref??c.catalog['/StructTreeRoot'];
  const rawKids=parent?.['/K'], resolved=c.get(rawKids), kids=Array.isArray(resolved)?resolved:rawKids;
  if(!n.ref||!parent||c.get(n.ref)!==n.dict||n.dict['/P']!==parentRef||
     n.dict['/NS']!==undefined||list(kids).filter(k=>k===n.ref).length!==1||
     (Array.isArray(kids)&&ref(rawKids)&&references(d,rawKids)!==1)) return false;
  const backlinkArrays=new Set(n.marks.map(m=>c.get(c.parentTree.get(c.get(m.scope)?.['/StructParents']))).filter(Array.isArray));
  const backlinkObjects=new Set(n.objects.map(m=>c.get(c.parentTree.get(c.get(m.object)?.['/StructParent']))));
  const knownKids=new Set(n.children.map(child=>child.dict));
  const idNames=c.get(c.get(c.root?.['/IDTree'])?.['/Names']);
  let valid=true;
  const visited=new Set();
  function walk(x,owner,key) {
    if(!valid)return;
    if(x===n.ref) {
      if((owner===parent&&key==='/K')||owner===kids||backlinkArrays.has(owner)||
         (knownKids.has(owner)&&key==='/P')||
         (Array.isArray(idNames)&&owner===idNames&&key%2===1&&
           asciiId(c.get(owner[key-1]))&&asciiId(c.get(owner[key-1]))===asciiId(c.get(n.dict['/ID'])))||
         (Array.isArray(owner)&&key%2===1&&backlinkObjects.has(n.dict)&&
          n.objects.some(o=>c.get(o.object)?.['/StructParent']===owner[key-1])))return;
      valid=false;
    } else if(ref(x)&&!visited.has(x)){
      visited.add(x);
      const e=d.raw['obj:'+x];
      walk(e?.value??e?.stream?.dict,null,null);
    } else if(Array.isArray(x))x.forEach((v,i)=>walk(v,x,i));
    else if(dict(x))for(const [k,v] of Object.entries(x))walk(v,x,k);
  }
  walk(d.raw.trailer.value,null,null);
  // Follow the target too; the ownership edge above deliberately did not recurse.
  visited.add(n.ref);walk(n.dict,null,null);
  return valid;
}

function boxFor(d,n,f) {
  const p=d.c.pages[f.page-1];
  return p?pageBox(p,n.box):null;
}
const overlap=(a,b)=>a&&b&&Math.min(a[2],b[2])>Math.max(a[0],b[0])&&Math.min(a[3],b[3])>Math.max(a[1],b[1]);
export function locate(d,f) {
  const {c}=d;
  if(!f.page||!f.place.object)return;
  const exact=c.nodes.find(n=>n.object===f.place.object);
  const mark=c.pages[f.page-1]?.marks.find(m=>m.object===f.place.object);
  const n=exact??(mark?.artifact?null:mark?.node);
  if(!n||n.page!==f.page||!isolated(d,n))return;
  const box=boxFor(d,n,f);
  if(f.place.box&&box&&!overlap(f.place.box,box))return;
  return {n,box};
}

export function roleFor(d,n,target) {
  const map=d.c.get(d.c.root?.['/RoleMap']);
  if(Object.hasOwn(map??{},target))fail('Diese Kennzeichnung wird in der PDF umgedeutet.');
  if(n?.role===target)return n.rawRole;
  // Keep the existing mapping untouched. Do not select an arbitrary custom name.
  return target;
}

export const skipNodes = (nodes,getRole=n=>n.role)=>{
  const skipped=[];
  let previous=0;
  for(const n of nodes){
    const level=headingLevel(getRole(n));
    if(!level)continue;
    if(level>previous+1)skipped.push(n);
    previous=level;
  }
  return skipped;
};
const tableConditions=new Set(['15-001','15-002','15-003']);
const noteConditions=new Set(['13-003','19-001','19-002','19-003','19-004']);
const languageConditions=new Set(['11-001','11-002','11-003','11-004','11-005','11-006','11-007']);
const descriptions=new Set(['13-004','28-004','28-005','28-011']);
const decorations=new Set(['18-001','01-001']);
export const findingConditions = new Set(['09-001','14-001','14-003','16-003',...tableConditions,...noteConditions,...languageConditions,...descriptions,...decorations]);
export function proposeFinding(d,f) {
  if(!findingConditions.has(f.condition))return null;
  const no=reason=>({reason});
  const {c}=d, rootRef=c.catalog['/StructTreeRoot'];
  if(f.condition==='28-011'){
    const obj=c.objects.find(o=>o.page===f.page&&(f.place.object===o.object||f.place.object===o.node.ref)&&o.dict['/Subtype']==='/Link');
    if(obj&&readString(d,obj.dict['/Contents']).trim()&&obj.node.role!=='/Link')
      return no('Der Link hat bereits Text, aber keine passende Link-Kennzeichnung. Eine Beschreibung würde diese Kennzeichnung nicht reparieren.');
  }
  if(!ref(rootRef)||c.root?.['/Namespaces']||c.catalog['/Extensions']||c.issues.length||
     !/^1\.[0-7]$/.test(d.rawJSON.qpdf[0].pdfversion)||
     (c.catalog['/Version']&&!/^\/1\.[0-7]$/.test(c.catalog['/Version'])))
    return no(c.issues.includes('unresolved or ambiguous marked content reference')?
      'Mindestens ein markiertes Stück lässt sich in der Lesestruktur nicht eindeutig finden. Deshalb ändern wir diese Datei nicht.':
      'Die Lesestruktur lässt sich nicht vollständig und sicher bearbeiten.');
  if(languageConditions.has(f.condition))return proposeLanguage(d,f);
  if(descriptions.has(f.condition))return proposeDescription(d,f);
  if(decorations.has(f.condition))return proposeDecoration(d,f);
  if(f.condition==='09-001')return proposeOrder(d,f);
  const hit=locate(d,f);
  if(!hit)return no('Seite und Kennzeichnung lassen sich nicht eindeutig zuordnen oder die Stelle wird mehrfach verwendet.');
  const {n,box}=hit;
  if(f.condition==='16-003')return proposeList(d,f,n,box);
  if(tableConditions.has(f.condition))return proposeCell(d,f,n,box);
  if(noteConditions.has(f.condition))return proposeNote(d,f,n,box);
  const quotation=nodeText(n);
  if(!box||!quotation||n.objects.length||!n.marks.length||n.children.length||
     n.marks.some(m=>!textMark(m)||m.page!==f.page||!noArtifactAncestor(d,m))||
     (f.condition==='14-001'?n.role!=='/P':!skipNodes(c.nodes).includes(n)))
    return no('Hier steht kein einfacher Absatz oder keine Überschrift mit einem Ebenensprung. Tabellenzellen, Dekoration und gemischte Inhalte bleiben unverändert.');
  for(let p=n.parent;p;p=p.parent)if(!tags.has(p.role))
    return no('Die Stelle liegt in einem anderen Element, zum Beispiel in einer Tabelle oder Liste.');
  const i=c.nodes.indexOf(n), nearby=[];
  for(const [label,seq] of [['Davor',c.nodes.slice(0,i).reverse()],['Danach',c.nodes.slice(i+1)]]) {
    const other=seq.find(q=>headingLevel(q.role));
    if(other)nearby.push(label+': '+words(other)+' «'+excerpt(nodeText(other))+'»'+(other.page?' (Seite '+other.page+')':'')+'.');
  }
  return {condition:f.condition,object:n.ref,page:n.page,box,anchor:'heading:'+n.ref,
    title:'Welche Überschriftenebene soll «'+excerpt(quotation)+'» haben?',
    before:words(n)+': «'+excerpt(quotation)+'».',after:'Überschrift auf der von Ihnen gewählten Ebene. Der sichtbare Text bleibt gleich.',
    change:nearby.join(' ')||'Keine nummerierte Überschrift in der Umgebung gefunden.',
    certainty:'Die Stelle ist bestimmt. Ob sie eine Überschrift ist und welche Ebene sie hat, entscheiden Sie.',
    kind:'word',ask:'Überschriftenebene',options:[1,2,3,4,5,6].map(String),
    edit:{op:'heading',object:n.ref}};
}

function proposeOrder(d,f){
  const hit=locate(d,f);
  if(!hit)return {reason:'Die Stelle lässt sich keinem einzelnen Element auf dieser Seite zuordnen.'};
  const {n}=hit, parent=n.parent;
  const groupOK=p=>tags.has(p?.role)||['/L','/Table'].includes(p?.role);
  if(!groupOK(parent)||!isolated(d,parent)||!Array.isArray(parent.dict['/K'])||
     parent.items.length!==parent.children.length||parent.dict['/K'].length!==parent.children.length)
    return {reason:'Es gibt keine klar getrennte Gruppe von Nachbarn unter derselben Kennzeichnung.'};
  const siblings=parent.children;
  const isHere=x=>samePage(x,f.page)&&x.ref&&x.dict['/P']===parent.ref;
  let first=siblings.indexOf(n),last=first;
  if(first<0||!isHere(n))return {reason:'Die markierte Stelle ist kein Nachbar auf dieser Seite.'};
  while(first>0&&isHere(siblings[first-1]))first--;
  while(last+1<siblings.length&&isHere(siblings[last+1]))last++;
  const group=siblings.slice(first,last+1);
  if(group.length<2||group.length>10||group.some(x=>!isolated(d,x))||
     (parent.role==='/L'&&group.some(x=>x.role!=='/LI'))||
     (parent.role==='/Table'&&!(group.length===2&&group.some(x=>x.role==='/Caption')&&
       group.some(x=>x.role==='/TBody'))))
    return {reason:'Nur zwei bis zehn direkte Nachbarn auf derselben Seite können umgestellt werden. Tabellenzeilen bleiben unverändert.'};
  const labels={'/Caption':'Legende','/TBody':'Tabelleninhalt','/Figure':'Abbildung','/L':'Liste','/LI':'Listeneintrag','/Note':'Anmerkung','/Form':'Feld','/Link':'Link','/Sect':'Abschnitt','/P':'Absatz'};
  const body=group.map(x=>{
    const t=excerpt(nodeText(x)||readString(d,x.dict['/Alt']));
    const name=headingLevel(x.role)?'Überschrift '+headingLevel(x.role):labels[x.role]??'Element';
    return name+(t?': '+t:'');
  });
  const boxes=group.map(x=>boxFor(d,x,f)).filter(Boolean);
  if(!boxes.length)return {reason:'Die Nachbarn lassen sich nicht auf dem Seitenbild zeigen.'};
  return {condition:f.condition,object:n.ref,page:n.page,box:hit.box??union(boxes),anchor:'order:'+parent.ref+':'+first,
    title:'In welcher Reihenfolge sollen diese Nachbarn gelesen werden?',
    before:'So stehen die Nachbarn jetzt im Lesetext.',
    after:'Nur die von Ihnen verschobenen Nachbarn ändern ihre Position im Lesetext.',
    change:'Mit Tab zu «Nach oben» oder «Nach unten» gehen und Eingabe oder Leertaste drücken. Danach die neue Reihenfolge ausdrücklich übernehmen.',
    certainty:'Alle gezeigten Elemente sind Nachbarn auf derselben Seite. Die richtige Lesereihenfolge entscheiden Sie.',
    order:body,ask:null,kind:'clear',edit:{op:'order',object:parent.ref,refs:group.map(x=>x.ref),first}};
}

export function writeOrder(e,v,obj){
  const now=obj['/K'];
  if(!Array.isArray(now)||!e.refs.every((r,i)=>now[e.first+i]===r))
    fail('Die Nachbarn haben sich seit der Planung geändert.');
  if(!Array.isArray(v)||v.length!==e.refs.length||new Set(v).size!==v.length||
     v.some(i=>!Number.isInteger(i)||i<0||i>=e.refs.length)||v.every((i,j)=>i===j))
    fail('Die Reihenfolge muss alle gezeigten Nachbarn genau einmal enthalten und sich vom Original unterscheiden.');
  now.splice(e.first,e.refs.length,...v.map(i=>e.refs[i]));
}

function proposeDecoration(d,f){
  const {c}=d, page=c.pages[f.page-1];
  const physical=page?.marks.find(m=>m.object===f.place.object);
  if(physical?.artifact&&!physical.node)
    return {reason:'Dieser Schmuck ist schon ausserhalb der Lesereihenfolge. Seine Art liesse sich nur im Seiteninhalt ändern.'};
  const hit=locate(d,f);
  if(!hit)return {reason:'Die Stelle lässt sich keiner einzelnen Kennzeichnung sicher zuordnen. Nichts wird ausgeblendet.'};
  const {n,box}=hit;
  if(n.marks.some(m=>!m.artifact&&noArtifactAncestor(d,m)))
    return {reason:'Die Stelle ist im Seiteninhalt nicht als Schmuck markiert. Ohne Lesekennzeichnung wäre sie weder vorgelesen noch als Schmuck markiert.'};
  const parent=n.parent, treeRef=c.root['/ParentTree'], tree=c.get(treeRef);
  const parentKey=c.get(page.ref)?.['/StructParents'];
  const backlinks=c.get(c.parentTree.get(parentKey));
  if(!box||!parent||!isolated(d,parent)||!['/P','/Span','/Figure'].includes(n.role)||
     n.children.length||n.objects.length||!n.marks.length||n.items.length!==n.marks.length||
     Object.keys(n.dict).some(k=>!bareKeys.includes(k))||!samePage(n,f.page)||
     !Array.isArray(parent.dict['/K'])||parent.dict['/K'].length<2||
     !Number.isInteger(parentKey)||!Array.isArray(backlinks)||!ref(treeRef)||references(d,treeRef)!==1||
     !Array.isArray(tree?.['/Nums'])||tree['/Kids']!==undefined||
     n.marks.some(m=>m.scope!==page.ref||backlinks[m.mcid]!==n.ref))
    return {reason:'Die schon markierte Stelle lässt sich nicht getrennt aus dem Lesetext nehmen, ohne weitere Angaben zu verändern.'};
  const t=excerpt(nodeText(n));
  return {condition:f.condition,object:n.ref,page:n.page,box,anchor:'decor:'+n.ref,
    title:'Soll diese Stelle nicht mehr vorgelesen werden?',
    before:'Noch im Lesetext'+(t?': «'+t+'».':'.'),
    after:'Nicht mehr im Lesetext. Die Stelle bleibt im Seiteninhalt als Schmuck markiert und sichtbar.',
    change:'Nur den Eintrag im Lesetext und seine Zuordnung entfernen.',
    certainty:'Die Stelle ist im Seiteninhalt bereits als Schmuck markiert. Ob sie weggelassen werden darf, entscheiden Sie ausdrücklich.',
    kind:'clear',ask:null,edit:{op:'decor',object:n.ref,parent:parent.ref,treeRef,parentKey,mcids:n.marks.map(m=>m.mcid)}};
}

export function writeDecoration(d,raw,e,at) {
  const parent=at(e.parent), tree=at(e.treeRef);
  const i=tree['/Nums'].findIndex((k,i)=>i%2===0&&k===e.parentKey);
  const link=parent['/K'].indexOf(e.object);
  if(i<0||link<0||parent['/K'].length<2)fail('Die Stelle lässt sich nicht mehr getrennt aus dem Lesetext nehmen.');
  const backlinks=[...deref(raw,tree['/Nums'][i+1])];
  for(const m of e.mcids){
    if(backlinks[m]!==e.object)fail('Der Schmuck teilt eine Zuordnung mit einer anderen Auswahl.');
    backlinks[m]=null;
  }
  parent['/K'].splice(link,1);
  tree['/Nums'][i+1]=backlinks;
}

function proposeDescription(d,f) {
  const {c}=d;
  const role={'13-004':'/Figure','28-004':'/Annot','28-005':'/Form','28-011':'/Link'}[f.condition];
  const noun={'/Figure':'Abbildung','/Annot':'Anmerkung','/Form':'Feld','/Link':'Link'}[role];
  const matches=c.objects.filter(o=>o.page===f.page&&o.object===f.place.object);
  const hit=locate(d,matches.length===1?{...f,place:{...f.place,object:matches[0].node.ref}}:f);
  if(!hit||hit.n.role!==role||!samePage(hit.n,f.page))
    return {reason:'Die passende Kennzeichnung und der Bildbereich sind nicht eindeutig.'};
  const n=hit.n, area=annotationArea(d,n);
  const box=role==='/Figure'?hit.box:area?.box;
  if(!box||(f.place.box&&!overlap(f.place.box,box)))
    return {reason:'Der Bildbereich lässt sich nicht zuverlässig zeigen.'};
  const existing=n.dict['/Alt'];
  if((existing!==undefined&&(!/^[ub]:/.test(c.get(existing)??'')||readString(d,existing).trim()))||
     n.dict['/ActualText']!==undefined)
    return {reason:'Die Stelle hat bereits eine Beschreibung, einen Ersatztext oder ein nicht eindeutig lesbares Beschreibungsfeld.'};
  if(role==='/Figure'){
    if(n.objects.length||!n.marks.some(m=>m.events.some(e=>e.kind!=='text'&&!e.clipped))||
       n.marks.some(m=>m.artifact||!noArtifactAncestor(d,m)))
      return {reason:'Unter dieser Kennzeichnung ist keine eindeutig sichtbare Abbildung gefunden worden.'};
  }else{
    const {dict:o}=area.o;
    if((role==='/Form')!==(o['/Subtype']==='/Widget')||(role==='/Link')!==(o['/Subtype']==='/Link')||
       (role==='/Form'&&(o['/Parent']!==undefined||o['/Kids']!==undefined))||
       readString(d,o[role==='/Form'?'/TU':'/Contents']).trim())
      return {reason:'Der Gegenstand hat bereits Text, ist ein anderes Objekt oder teilt die Feldangabe mit anderen Feldern.'};
  }
  const i=c.nodes.indexOf(n), nearby=[];
  for(const [where,seq] of [['Davor',c.nodes.slice(0,i).reverse()],['Danach',c.nodes.slice(i+1)]]){
    const p=seq.find(q=>q.page===n.page&&q.marks.length&&q.box&&nodeText(q));
    if(p)nearby.push(where+': «'+excerpt(nodeText(p))+'».');
  }
  const t=excerpt(nodeText(n));
  return {condition:f.condition,object:n.ref,page:n.page,box,anchor:'description:'+n.ref,
    title:role==='/Figure'?'Was vermittelt diese Abbildung?':
      role==='/Form'?'Wie soll dieses Feld beim Vorlesen heissen?':
      role==='/Link'?'Wohin führt dieser Link?':'Was soll zu dieser Anmerkung vorgelesen werden?',
    before:noun+' ohne Beschreibung.'+(t?' Sichtbarer Text: «'+t+'».':''),
    after:noun+' mit dem von Ihnen geschriebenen Text.',
    change:'Nur die Beschreibung an der Kennzeichnung ergänzen.',
    context:nearby.join(' ')||'Kein Text in der direkten Umgebung gefunden.',
    certainty:'Die Stelle wurde gefunden. Das Werkzeug schreibt keine Beschreibung für Sie.',
    kind:'word',ask:'Ihr Text für die Lesestruktur',edit:{op:'description',object:n.ref}};
}

function annotationArea(d,n) {
  const p=d.c.pages[n.page-1];
  if(!p||n.objects.length!==1)return null;
  const o=n.objects[0];
  if(o.page!==n.page||d.c.objects.filter(x=>x.object===o.object).length!==1||
     d.c.pages.flatMap(p=>p.annotations).filter(a=>a===o.object).length!==1)return null;
  const box=pageBox(p,d.c.get(o.dict['/Rect']));
  return box?{box,o}:null;
}
function proposeLanguage(d,f) {
  const {c}=d, catalogRef=d.raw.trailer.value['/Root'];
  const docOnly=['11-003','11-006'].includes(f.condition);
  const whole=docOnly||f.place.object===catalogRef||(f.condition==='11-007'&&!f.page&&!f.place.object);
  const base={condition:f.condition,kind:'word',
    certainty:'Die Stelle ist bestimmt. Welche Sprache gesprochen wird, entscheiden Sie.',
    ask:'Sprachcode, zum Beispiel de-CH, fr-CH, it-CH oder en-GB'};
  if(whole) {
    if(!ref(catalogRef)||references(d,catalogRef)!==1||(f.place.object&&f.place.object!==catalogRef)||
       !['11-003','11-006','11-007'].includes(f.condition))
      return {reason:'Der Hinweis lässt sich nicht den Angaben zum ganzen Dokument zuordnen.'};
    const prev=readString(d,c.catalog['/Lang']);
    if((docOnly&&languageCode(prev))||(f.condition==='11-003'&&!dict(c.get(c.catalog['/Outlines']))))
      return {reason:'Die gemeldete Dokumentangabe fehlt nicht, oder es gibt keine Lesezeichen.'};
    let metadata=null;
    if(f.condition==='11-007'){
      const slot=languageMetadata(d);
      if(!slot||(slot.id&&(references(d,slot.id)!==1||
        languageCode(slot.value)!==languageCode(prev))))
        return {reason:'Die Sprache steht auch in Dokumentangaben, die nicht eindeutig oder nicht getrennt geändert werden können.'};
      metadata=slot.id??null;
    }
    return {...base,object:catalogRef,page:f.page??1,anchor:'document-language',
      title:'Welche Sprache gilt als Standard für dieses Dokument?',
      before:'Dokumentsprache: '+(prev||'nicht angegeben')+'.',
      after:'Ihre Sprache gilt überall dort, wo keine andere Sprache angegeben ist.',
      change:metadata?'Der gleiche Sprachcode wird auch in den Dokumentangaben ersetzt. Die erste Seite dient als Beispiel.':
        'Nur der Sprachcode im Dokument wird ergänzt. Das Seitenbild dient als Beispiel.',
      edit:{op:'language',object:catalogRef,metadata}};
  }
  const hit=locate(d,f);
  if(!hit)return {reason:'Der Hinweis zeigt nicht eindeutig auf einen einzelnen Abschnitt dieser Seite.'};
  const {n}=hit, annot=annotationArea(d,n);
  const box=hit.box??annot?.box;
  if(!box||!samePage(n,f.page)||(f.place.box&&!overlap(f.place.box,box)))
    return {reason:'Die Stelle kann nicht auf einer einzelnen Seite gezeigt werden.'};
  let t=nodeText(n);
  const contentLanguage=n.marks.some(m=>m.lang||!noArtifactAncestor(d,m));
  const prev=effectiveLang(d,n);
  if(f.condition!=='11-007'&&languageCode(prev))
    return {reason:'Für die Stelle ist bereits eine Sprache angegeben.'};
  if(f.condition==='11-002'){
    const field=['/Alt','/ActualText','/E'].find(k=>readString(d,n.dict[k]).trim());
    t=field?readString(d,n.dict[field]):'';
  }else if(f.condition==='11-004'||f.condition==='11-005'){
    const o=annot?.o;
    t=o&&((f.condition==='11-005')===(o.dict['/Subtype']==='/Widget'))?
      readString(d,o.dict[f.condition==='11-005'?'/TU':'/Contents']):'';
  }else if(!n.marks.length||n.objects.length||n.children.length||contentLanguage)t='';
  if(!t.trim())return {reason:'Hier gibt es keinen einzelnen Text, dessen Sprache getrennt ergänzt werden kann.'};
  return {...base,object:n.ref,page:n.page,box,anchor:'passage-language:'+n.ref,
    title:'In welcher Sprache soll diese Stelle gelesen werden?',
    before:'«'+excerpt(t)+'». Hinterlegte Sprache: '+(prev||'keine')+'.',
    after:'Die Stelle wird mit Ihrer Sprachangabe gelesen. Der Wortlaut bleibt gleich.',
    change:'Nur die Sprachangabe an dieser Stelle wird geändert.',
    edit:{op:'language',object:n.ref}};
}

const idSyntax=/^[!-~]{1,120}$/;
function asciiId(s){
  if(typeof s!=='string')return null;
  const v=s.startsWith('u:')?s.slice(2):/^b:(?:[a-f\d]{2})+$/i.test(s)?Buffer.from(s.slice(2),'hex').toString('latin1'):null;
  return idSyntax.test(v??'')?v:null;
}
const notePattern=/^(?:\[\d+\]|\(\d+\)|\d+[.)]|[¹²³⁴⁵⁶⁷⁸⁹]+)\s+\S/u;
const refPattern=/^(?:\[[a-z\d]{1,12}\]|\([\p{L}][^()]{1,80},\s*\d{4}[a-z]?\)|[¹²³⁴⁵⁶⁷⁸⁹]+)$/iu;
const captionPattern=/^(?:(?:fig(?:ure)?\.?|abb(?:ildung)?\.?)|(table(?:au)?|tabelle|tabella))\s+\d{1,3}[a-z]?\s*[:.–—]\s*\S/iu;
const memoIds=new WeakMap();
function listIds(d) {
  if(memoIds.has(d))return memoIds.get(d);
  let ids=null;
  try{ids=scanIds(d);}catch{}
  memoIds.set(d,ids);
  return ids;
}
export const canWriteNoteIds=d=>Boolean(listIds(d));
function scanIds(d, preserveExistingEncoding=false) {
  const {c}=d, result=[];
  for(const entry of Object.values(d.raw)){
    const obj=entry.value;
    if(!dict(obj)||obj['/ID']===undefined||!('/S' in obj||obj['/Type']==='/StructElem'))continue;
    const n=c.nodes.find(n=>n.dict===obj);
    const id=asciiId(c.get(obj['/ID']));
    if(!id||!n?.ref)return null;
    result.push({ref:n.ref,id,raw:obj['/ID']});
  }
  const treeRef=c.root['/IDTree'];
  const exact=result.length||treeRef!==undefined?new PDF(readFileSync(d.file)):null;
  if(exact&&result.length) {
    const els=new Map(exact.elements().map(e=>[exact.id(e.raw),e]));
    for(const entry of result){
      const el=els.get(entry.ref);
      entry.bytes=el?exact.byteID(el):null;
      if(!entry.bytes||(!preserveExistingEncoding&&entry.bytes!==Buffer.from(entry.id,'ascii').toString('hex')))return null;
    }
  }
  if(treeRef!==undefined){
    const tree=c.get(treeRef), names=tree?.['/Names'];
    if(!Array.isArray(names)||names.length%2||Object.keys(tree).some(k=>k!=='/Names')||
       (ref(treeRef)&&references(d,treeRef)!==1))return null;
    const seen=new Set();
    let prev='';
    const rawDeref=v=>ref(v)?exact.rawToken(v):v;
    const rawTree=ref(treeRef)?rawDeref(treeRef):pdfDictValue(exact.rawToken(c.catalog['/StructTreeRoot']),'/IDTree');
    const rawNames=rawDeref(pdfDictValue(rawDeref(rawTree),'/Names'));
    for(let i=0;i<names.length;i+=2){
      const id=asciiId(c.get(names[i]));
      const rawName=rawDeref(pdfArrayValue(rawNames,i));
      const bytes=Buffer.isBuffer(rawName)?rawName.toString('hex'):null;
      if(!id||!bytes||bytes<=prev||!result.some(r=>r.id===id&&r.bytes===bytes&&r.ref===names[i+1]))return null;
      prev=bytes;seen.add(bytes);
    }
    if(result.some(r=>!seen.has(r.bytes)))return null;
  }
  return result;
}
function proposeNote(d,f,n,box) {
  const {c}=d, t=nodeText(n);
  const contents=x=>x.marks.every(m=>textMark(m)&&noArtifactAncestor(d,m))&&
    !x.objects.length&&x.children.every(contents);
  if(!box||!t||!samePage(n,f.page)||!contents(n))
    return {reason:'Die Textstelle lässt sich auf dieser Seite nicht klar abgrenzen.'};
  const base={condition:f.condition,object:n.ref,page:n.page,box,anchor:'note:'+n.ref,
    certainty:'Die Stelle ist bestimmt. Ob der Hinweis stimmt, entscheiden Sie.',
    kind:'clear',ask:null,change:'Die sichtbare Stelle und ihre Position im Lesetext bleiben gleich.'};
  const roleItem=(title,before,after,role)=>Object.hasOwn(c.get(c.root['/RoleMap'])??{},role)?
    {reason:'Die PDF deutet die Zielkennzeichnung um.'}:
    {...base,title,before,after,edit:{op:'role',object:n.ref,role}};
  if(f.condition==='13-003'){
    const found=t.match(captionPattern), siblings=n.parent?.children??[];
    const i=siblings.indexOf(n), role=found?.[1]?'/Table':'/Figure';
    const candidates=[siblings[i-1],siblings[i+1]].filter(s=>{
      if(s?.role!==role||!samePage(s,f.page)||!s.box||s.children.some(k=>k.role==='/Caption'))return false;
      const [x0,y0,x1,y1]=n.box, [a,b,z,w]=s.box;
      return Math.min(x1,z)-Math.max(x0,a)>.4*Math.min(x1-x0,z-a)&&
        Math.max(b-y1,y0-w)>=0&&Math.max(b-y1,y0-w)<=60;
    });
    if(!found||n.role!=='/P'||n.children.length||candidates.length!==1)
      return {reason:'Zu diesem Absatz gibt es keine einzelne, direkt benachbarte Abbildung oder Tabelle mit passender Legende.'};
    return roleItem('Ist «'+excerpt(t)+'» die Legende zur benachbarten '+(role==='/Table'?'Tabelle':'Abbildung')+'?',
      'Absatz: «'+excerpt(t)+'».','Legende an derselben Stelle: «'+excerpt(t)+'».','/Caption');
  }
  if(f.condition==='19-001'){
    if(!['/P','/Div'].includes(n.role)||!tags.has(n.parent?.role)||!notePattern.test(t))
      return {reason:'Die Stelle passt nicht zu einer klar abgegrenzten Anmerkung.'};
    const id=asciiId(c.get(n.dict['/ID']));
    let ids;
    try {ids=scanIds(d,true);}catch{}
    const own=ids?.find(x=>x.ref===n.ref);
    if(!id||!own||ids.filter(x=>x.bytes===own.bytes).length!==1)
      return {reason:'Die Anmerkung hat keine eigene, eindeutig zugeordnete Kennung. Der Plan ändert hier nicht gleichzeitig Rolle und Kennung.'};
    return roleItem('Soll «'+excerpt(t)+'» als Anmerkung gelesen werden?',
      'Gewöhnlicher Text mit Kennung «'+id+'».','Anmerkung mit derselben Kennung «'+id+'».','/Note');
  }
  if(f.condition==='19-002'){
    if(n.role!=='/Span'||n.parent?.role!=='/P'||n.children.length||!refPattern.test(t))
      return {reason:'Die Stelle ist kein einzeln gekennzeichneter, kurzer Verweis im Absatz.'};
    const proposal=roleItem('Soll «'+excerpt(t)+'» als Verweis gelesen werden?',
      'Textteil in «'+excerpt(nodeText(n.parent))+'».','Verweis «'+excerpt(t)+'». Es wird kein neues Sprungziel angelegt.','/Reference');
    return proposal;
  }
  const ids=listIds(d), id=asciiId(c.get(n.dict['/ID'])), missing=f.condition==='19-003';
  if(n.role!=='/Note'||!ids||!ref(c.catalog['/StructTreeRoot'])||(missing?n.dict['/ID']!==undefined:
    !id||ids.filter(x=>x.id===id).length<2||
    !d.fileChecks.findings.some(f=>f.condition==='19-004'&&f.object===n.ref)))
    return {reason:'Die Kennung fehlt nicht, ist nicht doppelt oder die Liste der Kennungen lässt sich nicht sicher bearbeiten.'};
  return {...base,kind:'word',title:'Welche eindeutige Kennung soll diese Anmerkung bekommen?',
    before:'«'+excerpt(t)+'»: '+(missing?'keine Kennung.':'Kennung «'+id+'» ist mehrfach vergeben.'),
    after:'Die Anmerkung erhält Ihre Kennung. Das Verzeichnis der Kennungen wird ergänzt.',
    ask:'Neue Kennung (Buchstaben, Ziffern, Punkt, Unterstrich oder Bindestrich)',
    edit:{op:'note-id',object:n.ref}};
}

export function writeNoteIds(d,selected,at) {
  const chosen=selected.filter(([a])=>a.edit.op==='note-id');
  if(!chosen.length)return;
  const old=listIds(d);
  if(!old)fail('Das Verzeichnis der Kennungen kann nicht sicher geändert werden.');
  const ids=new Map(old.map(r=>[r.ref,r]));
  for(const [a,id] of chosen) {
    if(!/^[A-Za-z0-9._-]{1,120}$/.test(id))fail('Die neue Kennung hat ein ungültiges Zeichen.');
    const r=a.edit.object;
    ids.set(r,{ref:r,id,raw:'u:'+id});
  }
  const ordered=[...ids.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  if(ordered.some((r,i)=>i>0&&ordered[i-1].id===r.id))
    fail('Mindestens eine Kennung ist weiterhin mehrfach vergeben. Geben Sie eine andere Kennung ein.');
  for(const [a] of chosen)at(a.edit.object)['/ID']=ids.get(a.edit.object).raw;
  // Copy the index at its only owner; old indirect objects are not modified.
  at(d.c.catalog['/StructTreeRoot'])['/IDTree']={'/Names':ordered.flatMap(r=>['u:'+r.id,r.ref])};
}

export const scopes={'Zeile':'/Row','Spalte':'/Column','Zeile und Spalte':'/Both'};
function proposeCell(d,f,n,box) {
  const {c}=d, row=n.parent;
  const groupRoles=new Set(['/THead','/TBody','/TFoot']);
  const table=groupRoles.has(row?.parent?.role)?row.parent.parent:row?.parent;
  const missing=f.condition==='15-003';
  if(!box||n.role!==(missing?'/TH':'/TD')||row?.role!=='/TR'||table?.role!=='/Table'||
     !samePage(n,f.page)||!n.marks.length||n.children.length||
     n.marks.some(m=>!textMark(m)||!noArtifactAncestor(d,m))||n.objects.length)
    return {reason:'Die Stelle ist keine passende, eindeutig abgegrenzte Tabellenzelle.'};
  const rows=table.children.flatMap(r=>groupRoles.has(r.role)?r.children:[r]);
  const width=rows[0]?.children.length??0, r=rows.indexOf(row), col=row.children.indexOf(n);
  const complicated=k=>k.dict['/ID']!==undefined||k.dict['/C']!==undefined||
    c.attributes(k).some(a=>a['/Headers']!==undefined||['/RowSpan','/ColSpan'].some(s=>s in a&&c.get(a[s])!==1));
  if(r<0||col<0||width<2||rows.length<2||rows.length>100||width>30||
     table.items.length!==table.children.length||
     table.children.some(k=>groupRoles.has(k.role)&&k.items.length!==k.children.length)||
     rows.some(k=>k.role!=='/TR'||k.items.length!==width||k.children.length!==width||
       k.children.some(m=>!['/TD','/TH'].includes(m.role)||!samePage(m,f.page)||complicated(m))))
    return {reason:'Diese Tabelle hat verbundene Zellen, besondere Zuordnungen oder keine einfache Form. Hier wird nichts geändert.'};
  if((f.condition==='15-001'&&col!==0)||(f.condition==='15-002'&&r!==0))
    return {reason:'Die Zelle liegt nicht am Anfang einer Zeile oder oben in der Spalte des gemeldeten Typs.'};
  const attrs=c.get(n.dict['/A']);
  const entries=list(attrs);
  if(n.dict['/R']!==undefined||entries.some(a=>!dict(c.get(a))))
    return {reason:'Die Zellenangaben lassen sich nicht getrennt ergänzen.'};
  const owners=entries.filter(a=>c.get(c.get(a)['/O'])==='/Table');
  if(owners.length>1||owners.some(a=>c.get(a)['/Scope']!==undefined))
    return {reason:'Die Zelle hat bereits eine Zuordnung oder mehrere Tabellenangaben. Diese bleiben unverändert.'};
  if(!missing&&Object.hasOwn(c.get(c.root['/RoleMap'])??{},'/TH'))
    return {reason:'Die PDF deutet die Kennzeichnung für Tabellenköpfe um.'};
  const target=f.condition==='15-001'?'Zeile':f.condition==='15-002'?'Spalte':null;
  const label=excerpt(nodeText(n));
  return {condition:f.condition,object:n.ref,page:n.page,box,anchor:'cell:'+n.ref,
    title:missing?'Für welche Zellen ist «'+label+'» der Kopf?':
      'Soll «'+label+'» als Kopf für diese '+target+' gelesen werden?',
    before:(missing?'Kopf ohne Angabe, wofür er gilt':'Datenzelle')+' (Zeile '+(r+1)+', Spalte '+(col+1)+'): «'+label+'».',
    after:missing?'Der Kopf gilt für die von Ihnen gewählte Richtung.':
      'Kopf für die '+target+': «'+label+'».',
    change:'Nur diese Zelle wird geändert. Sichtbarer Text und Anordnung bleiben gleich.',
    certainty:'Die Zelle wurde gefunden. Welche Bedeutung sie in der Tabelle hat, entscheiden Sie.',
    kind:missing?'word':'clear',ask:missing?'Gilt für':null,
    ...(missing?{options:Object.keys(scopes)}:{}),
    edit:{op:'cell',object:n.ref,target,attributes:entries,owner:owners.length?entries.indexOf(owners[0]):-1,wasArray:Array.isArray(attrs)}};
}

export function writeCell(d,e,value,obj) {
  const scope=scopes[e.target??value];
  if(!scope)fail('Die Zuordnung des Tabellenkopfs fehlt.');
  const entries=[...e.attributes], prior=d.c.get(entries[e.owner]);
  const attr={...prior,'/O':'/Table','/Scope':scope};
  if(e.owner===-1)entries.push(attr);else entries[e.owner]=attr;
  obj['/A']=e.wasArray||entries.length!==1?entries:entries[0];
  if(e.target)obj['/S']=roleFor(d,null,'/TH');
}

const bullet=/^(?:[•◦▪‣–-]|[1-9]\d{0,6}[.)])(?=\s|$)/u;
const pointNames={'•':'/Disc','◦':'/Circle','▪':'/Square','‣':'/None','–':'/None','-':'/None'};
const union=boxes=>[Math.min(...boxes.map(b=>b[0])),Math.min(...boxes.map(b=>b[1])),
  Math.max(...boxes.map(b=>b[2])),Math.max(...boxes.map(b=>b[3]))];
const bareKeys=['/Type','/S','/P','/Pg','/K'];
const splitRefusal='Listenzeichen und Text stehen im selben markierten Stück. Eine Trennung würde den Seiteninhalt ändern. Daher wird nichts umgebaut.';
function proposeList(d,f,n,box) {
  const {c}=d, parent=n.parent;
  if(n.role==='/P'&&n.marks.length===1&&bullet.test(markText(n.marks[0]))&&
     markText(n.marks[0]).replace(bullet,'').trim())return {reason:splitRefusal};
  if(!parent||!tags.has(parent.role)||!isolated(d,parent)||!box||
     !parent.children.includes(n)||!Array.isArray(parent.dict['/K'])||
     parent.items.length!==parent.children.length||parent.dict['/K'].length!==parent.children.length)
    return {reason:'Die Absätze liegen nicht sicher nebeneinander unter derselben Kennzeichnung.'};
  for(let p=parent;p;p=p.parent)if(!tags.has(p.role))
    return {reason:'Die Liste liegt in einem anderen Element, zum Beispiel in einer Tabelle.'};
  const candidate=p=>p.role==='/P'&&p.page===n.page&&bullet.test(nodeText(p));
  if(!candidate(n))return {reason:'Dieser Absatz beginnt nicht mit einem erkennbaren Listenzeichen.'};
  let first=parent.children.indexOf(n),last=first;
  while(first>0&&candidate(parent.children[first-1]))first--;
  while(last+1<parent.children.length&&candidate(parent.children[last+1]))last++;
  const group=parent.children.slice(first,last+1);
  if(group.length<2||group.length>60)return {reason:'Es gibt keine kurze Gruppe aus mindestens zwei aufeinanderfolgenden Listenabsätzen.'};
  const labels=group.map(p=>nodeText(p).match(bullet)[0]);
  const num=labels[0].match(/^(\d+)([.)])$/);
  const format=num&&labels.every((l,i)=>l===String(Number(num[1])+i)+num[2])?'/Decimal':
    labels.every(l=>l===labels[0])?pointNames[labels[0]]:null;
  if(!format)return {reason:'Die benachbarten Absätze haben keine gleichartigen oder fortlaufenden Listenzeichen.'};
  const pageRef=c.pages[n.page-1].ref;
  const parentKey=c.get(pageRef)?.['/StructParents'];
  const backlinks=c.get(c.parentTree.get(parentKey));
  const treeRef=c.root['/ParentTree'], tree=c.get(treeRef);
  // Only a single, private /Nums dictionary. Neither the old array nor any page object is edited.
  if(!Array.isArray(backlinks)||!Number.isInteger(parentKey)||!Array.isArray(tree?.['/Nums'])||
     tree['/Kids']!==undefined||!ref(treeRef)||references(d,treeRef)!==1)
    return {reason:'Die Zuordnung der Textstücke ist nicht als einfache, getrennte Liste gespeichert.'};
  const rows=[];
  for(const [i,p] of group.entries()){
    const rawKids=list(p.dict['/K']);
    if(!isolated(d,p)||p.rawRole!=='/P'||Object.keys(p.dict).some(k=>!bareKeys.includes(k))||
       !samePage(p,n.page)||p.marks.length!==p.items.length||p.marks.length!==rawKids.length||
       p.marks.some(m=>m.scope!==pageRef||!textMark(m)||!noArtifactAncestor(d,m)||backlinks[m.mcid]!==p.ref)||
       rawKids.some((k,j)=>k!==p.marks[j].mcid&&(ref(k)||k?.['/Type']!=='/MCR'||k['/Stm']!==undefined||k['/MCID']!==p.marks[j].mcid)))
      return {reason:'Mindestens ein Absatz hat weitere Angaben, geteilte Textstücke oder eine nicht eindeutige Zuordnung.'};
    if(p.marks.length<2||markText(p.marks[0])!==labels[i])
      return {reason:splitRefusal};
    rows.push({object:p.ref, label:rawKids[0], body:rawKids.slice(1), mcids:p.marks.map(m=>m.mcid)});
  }
  const boxes=group.map(p=>boxFor(d,p,f));
  if(boxes.some(b=>!b))return {reason:'Nicht alle Listeneinträge lassen sich auf dem Seitenbild zeigen.'};
  if(['/L','/LI','/Lbl','/LBody'].some(role=>Object.hasOwn(c.get(c.root['/RoleMap'])??{},role)))
    return {reason:'Die PDF deutet mindestens eine der benötigten Listenkennzeichnungen um.'};
  const sample=group.map(p=>excerpt(nodeText(p))).join(' | ');
  return {condition:f.condition,object:rows[0].object,anchor:'list:'+rows[0].object,page:n.page,box:union(boxes),
    title:'Sollen diese '+rows.length+' Absätze als eine Liste gelesen werden?',
    before:'Einzelne Absätze: '+sample,
    after:'Eine Liste mit '+rows.length+' Einträgen. Listenzeichen und Text werden je Eintrag getrennt gekennzeichnet.',
    change:'Die Reihenfolge und der Inhalt bleiben gleich.',
    certainty:'Die Listenzeichen liegen getrennt vom Text. Ob diese Absätze zusammengehören, entscheiden Sie.',
    kind:'clear',ask:null,edit:{op:'list',object:parent.ref,rows,format,pageRef,parentKey,treeRef,first}};
}

function references(d,r) {
  let count=0;
  const visit=x=>{if(x===r)count++;
    else if(Array.isArray(x))x.forEach(visit);
    else if(dict(x))Object.values(x).forEach(visit);};
  for(const e of Object.values(d.raw))if(e.stream?.dict?.['/Type']!=='/XRef')visit(e.value??e.stream?.dict);
  return count;
}

export function writeList(d,raw,e,at,allocate) {
  const parent=at(e.object), tree=at(e.treeRef);
  const i=tree['/Nums'].findIndex((k,i)=>i%2===0&&k===e.parentKey);
  if(i<0)fail('Die Zuordnung der Listeneinträge fehlt.');
  const backlinks=[...deref(raw,tree['/Nums'][i+1])];
  const container=allocate({'/Type':'/StructElem','/S':'/L','/P':e.object,'/Pg':e.pageRef,
    '/K':e.rows.map(r=>r.object),'/A':{'/O':'/List','/ListNumbering':e.format}});
  const from=parent['/K'].indexOf(e.rows[0].object);
  if(from<0||!e.rows.every((r,i)=>parent['/K'][from+i]===r.object))fail('Die ausgewählten Listen überschneiden sich.');
  parent['/K'].splice(from,e.rows.length,container);
  for(const row of e.rows) {
    const item=at(row.object);
    const common={'/Type':'/StructElem','/P':row.object,'/Pg':e.pageRef};
    const label=allocate({...common,'/S':'/Lbl','/K':row.label});
    const body=allocate({...common,'/S':'/LBody','/K':row.body.length===1?row.body[0]:row.body});
    item['/P']=container;item['/S']='/LI';item['/K']=[label,body];
    for(const [j,m] of row.mcids.entries()){
      if(backlinks[m]!==row.object)fail('Ein Listenstück wurde schon für eine andere Änderung beansprucht.');
      backlinks[m]=j===0?label:body;
    }
  }
  tree['/Nums'][i+1]=backlinks;
}
const deref=(raw,x)=>ref(x)?raw['obj:'+x]?.value:x;

export function validateHeadings(d,selected) {
  const edits=selected.filter(([a])=>a.edit.op==='heading');
  if(!edits.length)return;
  const roles=new Map(edits.map(([a,v])=>[a.object,'/H'+v]));
  const old=new Set(skipNodes(d.c.nodes));
  const updated=skipNodes(d.c.nodes,n=>roles.get(n.ref)??n.role);
  if(updated.some(n=>!old.has(n)||roles.has(n.ref)))
    fail('Die gewählten Ebenen lassen einen Ebenensprung bestehen oder erzeugen einen neuen. Prüfen Sie die Überschriften davor und danach.');
}
