import {isDeepStrictEqual as equal} from 'node:util';
import {pageBox} from '../pdf-guide/reader.mjs';
import {xml} from '../pdf-last-rules/lib/xml.mjs';
import {isolated, nodeText, roleFor} from './finding-repairs.mjs';
import {readString} from './language.mjs';
import {looksLikePlaceholder} from './title.mjs';
import {dict, fail, ref} from './pdf.mjs';

const dc='http://purl.org/dc/elements/1.1/';
const rdf='http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const show=s=>String(s??'').replace(/[\p{Cc}\p{Cf}]/gu,' ').trim().slice(0,200);
const escape=s=>s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const titleXML=(s,d,r)=>'<'+d+':title><'+r+':Alt><'+r+':li xml:lang="x-default">'+escape(s)+'</'+r+':li></'+r+':Alt></'+d+':title>';
const own=(o,k)=>Object.hasOwn(o??{},k);
const array=x=>Array.isArray(x)?x:[];
const entries=new Set(['06-001','06-002','06-003','07-001','07-002','20-001','20-002','20-003',
  '21-001','25-001','26-001','26-002','28-008','28-009','28-010','28-012']);
export const entryRules={
  '5-1':['06-002'],'5-2':['06-002'],'7.1-8':['06-001'],'7.1-9':['06-003','06-001'],
  '7.1-10':['07-001','07-002'],'7.10-1':['20-001','20-002'],'7.10-2':['20-003'],
  '7.11-1':['21-001'],'7.15-1':['25-001'],'7.16-1':['26-002'],
  '7.18.3-1':['28-008','28-009'],'7.18.4-1':['28-010'],'7.18.5-2':['28-012']
};
export function inbound(d,wanted) {
  let n=0;
  const walk=x=>{
    if(x===wanted)n++;
    else if(Array.isArray(x))x.forEach(walk);
    else if(dict(x))Object.values(x).forEach(walk);
  };
  for(const e of Object.values(d.raw))if(e.stream?.dict?.['/Type']!=='/XRef')walk(e.value??e.stream?.dict);
  return n;
}
const editable=(d,object)=>ref(object)&&dict(d.raw['obj:'+object]?.value)&&inbound(d,object)===1;
const allowed=(d)=>/^1\.[0-7]$/.test(d.rawJSON.qpdf[0].pdfversion)&&
  (!d.c.catalog['/Version']||/^\/1\.[0-7]$/.test(d.c.catalog['/Version']))&&
  !d.c.catalog['/Extensions']&&!d.c.root?.['/Namespaces'];
export const ordinaryTags=d=>allowed(d)&&!d.c.issues.length;

function metadata(d) {
  const id=d.c.catalog['/Metadata'], raw=d.raw['obj:'+id]?.stream;
  if(!ref(id)||inbound(d,id)!==1||raw?.dict?.['/Type']!=='/Metadata'||raw.dict['/Subtype']!=='/XML'||
    raw.dict['/Filter']||!raw.data||raw.data.length>2_000_000)return;
  try {
    const bytes=Buffer.from(raw.data,'base64'), source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
    if(/<\?xpacket\s+end\s*=\s*['"]r['"]/.test(source))return;
    const tree=xml(bytes), descriptions=[];
    let hasTitle=false;
    function walk(n,p) {
      if(n.uri===dc&&n.local==='title'||n.attrs.some(a=>a.uri===dc&&a.local==='title'))hasTitle=true;
      if(n.uri===rdf&&n.local==='Description'&&p?.uri===rdf&&p.local==='RDF'&&
        n.attrs.some(a=>a.uri===rdf&&a.local==='about'&&a.value===''))descriptions.push(n);
      n.children.forEach(ch=>walk(ch,n));
    }
    walk(tree);
    if(hasTitle||descriptions.length!==1)return;
    const [target]=descriptions, closing='</'+target.qname+'>', at=source.indexOf(closing);
    const prefix=uri=>[...target.ns].find(([k,v])=>k&&v===uri)?.[0];
    const dcp=prefix(dc), rdfp=prefix(rdf);
    if(at<0||source.lastIndexOf(closing)!==at)return;
    if(!dcp||!rdfp)return;
    return {id,source,at,tree,target,dcp,rdfp};
  } catch {return;}
}
const configSlots=d=>{
  const oc=d.c.get(d.c.catalog['/OCProperties']);
  if(!dict(oc))return [];
  return [['/D',oc['/D']],...array(d.c.get(oc['/Configs'])).map((r,i)=>[i,r])].flatMap(([slot,r])=>{
    const o=d.c.get(r);return dict(o)?[{slot,r,o}]:[];
  });
};
const pageRect=(d,p,o)=>pageBox(p,d.c.get(o['/Rect']));
export function nextParentKey(d) {
  const root=d.c.root, key=root?.['/ParentTreeNextKey'];
  const highest=Math.max(-1,...d.c.parentTree.keys());
  if(key!==undefined&&(!Number.isSafeInteger(key)||key<=highest))return null;
  const next=key??highest+1;
  if(next<0||next>=2**31-1)return null;
  let r=root?.['/ParentTree'];
  for(let i=0;i<32;i++){
    const tree=d.c.get(r), kids=d.c.get(tree?.['/Kids']), nums=d.c.get(tree?.['/Nums']);
    if(!dict(tree)||ref(r)&&inbound(d,r)!==1||Object.keys(tree).some(k=>!['/Kids','/Nums','/Limits'].includes(k)))return null;
    if(Array.isArray(nums)&&kids===undefined&&!nums.some((n,i)=>i%2===0&&(!Number.isInteger(n)||i&&n<=nums[i-2])))return next;
    if(!Array.isArray(kids)||!kids.length||nums!==undefined)return null;
    r=kids.at(-1);
  }
  return null;
}
export function canBindAnnotation(d) {
  const {c}=d, tree=c.catalog['/StructTreeRoot'];
  return ordinaryTags(d)&&ref(tree)&&inbound(d,tree)===1+c.nodes.filter(n=>!n.parent&&n.dict['/P']===tree).length&&
    nextParentKey(d)!==null;
}
export function linkAnnotation(d,e,at,allocate,role,update=null) {
  const c=d.c, key=nextParentKey(d), root=at(c.catalog['/StructTreeRoot']), row=at(e.row);
  if(key===null||root['/ParentTreeNextKey']!==c.root['/ParentTreeNextKey'])
    fail('Bitte diese Anmerkungen einzeln freigeben.');
  const objr={'/Type':'/OBJR','/Obj':e.object,'/Pg':e.page};
  const children=c.get(row['/K']), kids=children===undefined?[]:Array.isArray(children)?[...children]:[row['/K']];
  let tag;
  if(role){
    tag=allocate({'/Type':'/StructElem','/S':role,'/P':e.row,'/Pg':e.page,'/K':objr});
    const pos=e.after?kids.indexOf(e.after)+1:kids.length;
    if(e.after&&!pos)fail('Der Nachbar lässt sich nicht mehr finden.');
    kids.splice(pos,0,tag);
  }else{
    tag=e.row;kids.push(objr);
  }
  row['/K']=kids;
  at(e.object)['/StructParent']=key;
  let prior=root['/ParentTree'];
  if(update){
    let found=0;
    function replace(r,depth=0){
      const source=c.get(r);
      if(depth>32||!dict(source))fail('Das Verzeichnis der Lesestruktur ist nicht eindeutig.');
      const nums=c.get(source['/Nums']), kids=c.get(source['/Kids']);
      if(Array.isArray(nums)){
        const i=nums.findIndex((k,i)=>i%2===0&&k===update.key);
        if(i<0)return r;
        const owners=c.get(nums[i+1]);
        if(!Array.isArray(owners)||owners[update.mcid]!==update.from||ref(r)&&inbound(d,r)!==1)
          fail('Das markierte Linkstück ist nicht eindeutig zugeordnet.');
        const next=[...nums], replaced=[...owners];
        replaced[update.mcid]=update.to;next[i+1]=replaced;found++;
        return {...source,'/Nums':next};
      }
      if(!Array.isArray(kids))fail('Das Verzeichnis der Lesestruktur ist nicht lesbar.');
      const next=kids.map(k=>replace(k,depth+1));
      if(next.every((x,i)=>x===kids[i]))return r;
      if(ref(r)&&inbound(d,r)!==1)fail('Das Verzeichnis wird an mehreren Stellen verwendet.');
      return {...source,'/Kids':next};
    }
    prior=replace(prior);
    if(found!==1)fail('Das markierte Linkstück ist nicht eindeutig zugeordnet.');
  }
  const extend=r=>{
    const source=c.get(r), node={...source};
    if(Array.isArray(c.get(node['/Nums'])))node['/Nums']=[...c.get(node['/Nums']),key,tag];
    else {
      const kids=[...c.get(node['/Kids'])];
      kids[kids.length-1]=extend(kids.at(-1));
      node['/Kids']=kids;
    }
    if(node['/Limits']!==undefined){
      const old=c.get(node['/Limits']);
      if(!Array.isArray(old)||old.length!==2||!old.every(Number.isInteger))
        fail('Die Grenzen im Verzeichnis der Lesestruktur sind unklar.');
      node['/Limits']=[old[0],key];
    }
    return node;
  };
  root['/ParentTree']=extend(prior);
  root['/ParentTreeNextKey']=key+1;
}
function orphanFields(d) {
  const {c}=d;
  if(!canBindAnnotation(d)||own(c.get(c.root['/RoleMap']),'/Form'))return [];
  const out=[];
  for(const p of c.pages) for(const object of p.annotations){
    const o=c.get(object), rect=c.get(o?.['/Rect']), box=pageRect(d,p,o??{});
    if(!box||o['/Subtype']!=='/Widget'||own(o,'/StructParent')||own(o,'/Kids')||own(o,'/Parent')||
      !readString(d,o['/TU']).trim()||!['/Tx','/Btn','/Ch'].includes(o['/FT'])||
      c.objects.some(x=>x.object===object)||c.pages.flatMap(q=>q.annotations).filter(a=>a===object).length!==1||
      array(c.get(c.get(c.catalog['/AcroForm'])?.['/Fields'])).filter(a=>a===object).length!==1||
      inbound(d,object)!==2||((o['/F']??0)&2))continue;
    const near=c.nodes.filter(n=>n.role==='/P'&&n.page===p.n&&n.box&&n.items.length===1&&n.marks.length===1&&
      n.box[2]<rect[0]&&rect[0]-n.box[2]<180&&n.box[1]>=rect[1]-1&&n.box[3]<=rect[3]+1&&/:\s*$/u.test(nodeText(n)));
    if(near.length!==1)continue;
    const [label]=near, row=label.parent;
    if(row?.role!=='/Div'||row.items.length!==1||!isolated(d,row)||!isolated(d,label)||
      !row.parent?.children.some(s=>s!==row&&s.role==='/Div'&&s.children.length===2&&
        s.children[0].role==='/P'&&s.children[1].role==='/Form'&&s.children[1].objects.length===1))continue;
    out.push(action('28-010',object,'widget:'+object,p.n,
      'Gehört dieses Formularfeld zu «'+show(nodeText(label))+'»?',
      'Das Feld hat keine Stelle in der Lesereihenfolge.','Das Feld folgt auf seine Beschriftung.',
      {op:'easy-entry',object,mode:'widget-add',row:row.ref,page:p.ref},null,
      pageRect(d,p,{ '/Rect':[Math.min(rect[0],label.box[0]),Math.min(rect[1],label.box[1]),rect[2],Math.max(rect[3],label.box[3])] })));
  }
  return out;
}
function action(condition,object,anchor,page,title,before,after,edit,ask=null,box=null,change='Nur die gespeicherte Angabe wird geändert. Das Seitenbild bleibt gleich.') {
  return {condition,object,anchor:'easy-entry:'+anchor,page,title,before,after,edit,ask,box,change,
    kind:ask?'word':'clear',certainty:'Die Stelle ist in der Datei eindeutig bestimmt.'};
}
const refusal=reason=>({reason});

export function entryCandidates(d,condition) {
  if(!entries.has(condition)||!allowed(d))return [];
  const {c}=d, root=d.raw.trailer.value['/Root'], out=[];
  const catalog=editable(d,root);
  const put=(o,key,value,pageKey=false)=>({op:'easy-entry',object:o,key,value,pageKey,mode:'set'});
  const emit=(...args)=>out.push(action(condition,...args));
  const info=readString(d,c.get(d.raw.trailer.value['/Info'])?.['/Title']).trim();
  const proposedTitle=info&&!looksLikePlaceholder(info)&&info===show(info)?info:null;
  if(condition==='06-003'){
    const slot=metadata(d);
    if(slot)emit(slot.id,condition,1,proposedTitle?'Soll der vorhandene Titel auch in den Dokumentangaben stehen?':'Welchen Titel soll das Dokument haben?',
      'In den Dokumentangaben fehlt der Titel.','Die Dokumentangaben enthalten '+(proposedTitle?'«'+show(proposedTitle)+'».':'Ihren Titel.'),
      {op:'easy-entry',object:slot.id,mode:'xmp-title',title:proposedTitle},proposedTitle?null:'Titel');
  } else if(catalog&&['07-001','07-002'].includes(condition)){
    const pref=c.get(c.catalog['/ViewerPreferences']), key='/DisplayDocTitle', raw=pref?.[key], setting=c.get(raw);
    if((pref===undefined||dict(pref))&&(condition==='07-001'?raw===undefined:raw!==undefined&&setting!==true&&typeof setting==='boolean'))
      emit(root,condition,1,'Soll beim Öffnen der Dokumenttitel statt des Dateinamens erscheinen?',
        raw===undefined?'Es ist nicht festgelegt, dass der Titel erscheint.':'Das Programm soll den Dateinamen anzeigen.',
        'Das Programm soll den Dokumenttitel anzeigen.',put(root,'/ViewerPreferences',{...pref,[key]:true}));
  } else if(['28-008','28-009'].includes(condition)&&!c.issues.length) {
    for(const p of c.pages){
      const page=c.get(p.ref), current=page['/Tabs'];
      if(!p.annotations.length||!p.annotations.every(r=>ref(r)&&dict(c.get(r)))||inbound(d,p.ref)<1||
         !(condition==='28-008'?current===undefined:current!==undefined&&c.get(current)!=='/S'))continue;
      // Page /P back-references are normal. Its location in the page tree must be unique.
      if(c.pages.filter(q=>q.ref===p.ref).length!==1)continue;
      emit(p.ref,condition+':'+p.ref,p.n,'Soll die Tabulatortaste der Lesereihenfolge folgen?',
        condition==='28-008'?'Auf dieser Seite ist keine Reihenfolge für die Tabulatortaste festgelegt.':'Die Tastatur folgt nicht der festgelegten Lesereihenfolge.',
        'Mit der Tabulatortaste folgt man der Lesestruktur.',put(p.ref,'/Tabs','/S',true));
    }
  } else if(['28-010','28-012'].includes(condition)){
    for(const o of c.objects){
      const p=c.pages[o.page-1], n=o.node, target=condition==='28-010'?'/Widget':'/Link';
      if(!p||o.dict['/Subtype']!==target||c.pages.flatMap(p=>p.annotations).filter(a=>a===o.object).length!==1||
        c.objects.filter(a=>a.object===o.object).length!==1||n.page!==o.page)continue;
      const box=pageRect(d,p,o.dict);
      if(!box||((o.dict['/F']??0)&2))continue;
      if(condition==='28-010'&&['/P','/Div','/Span'].includes(n.role)&&n.items.length===1&&n.objects.length===1&&isolated(d,n)&&
        !own(c.get(c.root['/RoleMap']),'/Form')){
        emit(o.object,condition+':'+o.object,p.n,'Soll diese Stelle als Formularfeld gelesen werden?',
          'Das Formularfeld steht in einer gewöhnlichen Kennzeichnung.','Das Feld wird als Formularfeld erkannt.',
          {op:'easy-entry',object:n.ref,mode:'form'},null,box);
      }else if(condition==='28-012'&&n.role==='/Link'&&!readString(d,o.dict['/Contents']).trim()&&inbound(d,o.object)===2){
        emit(o.object,condition+':'+o.object,p.n,'Wie soll dieser Link vorgelesen werden?',
          'Am Link selbst fehlt die Beschreibung.','Beim Link steht Ihre Beschreibung.',
          put(o.object,'/Contents',null,true),'Beschreibung für den Link',box);
      }
    }
    if(condition==='28-010')out.push(...orphanFields(d));
  } else if(catalog&&['20-001','20-002','20-003'].includes(condition)){
    for(const {slot,r,o} of configSlots(d)){
      const isDefault=slot==='/D';
      if(ref(r)&&inbound(d,r)!==1)continue;
      if(condition==='20-003'){
        const as=c.get(o['/AS']);
        if(!Array.isArray(as)||!as.every(a=>{
          const rule=c.get(a), groups=c.get(rule?.['/OCGs']);
          return Array.isArray(groups)&&groups.every(g=>ref(g)&&c.get(g)?.['/Type']==='/OCG'&&!own(c.get(g),'/Usage'));
        }))continue;
      }else if((condition==='20-002')!==isDefault||readString(d,o['/Name']).trim())continue;
      const mode=condition==='20-003'?'layer-remove':'layer-name', place=isDefault?'Standardansicht':'Ansicht '+(slot+1);
      emit(ref(r)?r:root,condition+':'+slot,1,
        mode==='layer-remove'?'Soll die wirkungslose Umschaltregel entfernt werden?':'Wie soll die '+place+' heissen?',
        mode==='layer-remove'?place+' hat eine Regel ohne wirksame Ebenenangaben.':place+' hat keinen Namen.',
        mode==='layer-remove'?'Die wirkungslose Regel entfällt.':place+' hat den von Ihnen gewählten Namen.',
        {op:'easy-entry',object:root,mode,slot},mode==='layer-name'?'Name der Ansicht':null);
    }
  } else if(condition==='21-001'){
    const visited=new Set();
    function walk(r,depth=0){
      const o=c.get(r);
      if(!dict(o)||depth>32||visited.has(o)||ref(r)&&inbound(d,r)!==1)return;
      visited.add(o);
      const names=array(c.get(o['/Names']));
      for(let i=1;i<names.length;i+=2){
        const object=names[i], item=c.get(object), ef=c.get(item?.['/EF']);
        if(!editable(d,object)||!dict(ef))continue;
        const f=readString(d,item['/F']).trim(), uf=readString(d,item['/UF']).trim();
        if(Boolean(f)===Boolean(uf))continue;
        const name=f||uf, key=f?'/UF':'/F', data=ef[f?'/F':'/UF'];
        if(!/^[A-Za-z0-9][A-Za-z0-9 ._()-]{0,180}$/.test(name)||d.raw['obj:'+data]?.stream?.dict?.['/Type']!=='/EmbeddedFile'||
           own(ef,key)&&ef[key]!==data)continue;
        emit(object,condition+':'+object,1,'Soll der vorhandene Dateiname auch im zweiten Namensfeld stehen?',
          'Beim Anhang «'+show(name)+'» fehlt eine Namensangabe.',
          'Beide Namensfelder enthalten «'+show(name)+'». Der Anhang bleibt gleich.',
          {op:'easy-entry',object,mode:'file-name',key,value:name,data});
      }
      for(const kid of array(c.get(o['/Kids'])))walk(kid,depth+1);
    }
    walk(c.get(c.catalog['/Names'])?.['/EmbeddedFiles']);
  }
  return out;
}

export function proposeEntry(d,f) {
  if(!entries.has(f.condition))return null;
  const reason={
    '06-001':'Neue Dokumentangaben ohne PDF/UA-Erklärung würden eine neue Prüfmeldung auslösen. Eine solche Erklärung darf das Werkzeug nicht abgeben.',
    '06-002':'Nur die herausgebende Stelle darf nach eigener Prüfung eine PDF/UA-Erklärung abgeben.',
    '25-001':'Ein dynamisches Formular kann in anderen Programmen ein anderes Seitenbild erzeugen. Das muss im Ausgangsprogramm entschieden werden.',
    '26-001':'Passwörter und Berechtigungen bleiben unverändert.',
    '26-002':'Passwörter und Berechtigungen bleiben unverändert.',
    '20-003':'Die Umschaltregel könnte die Sichtbarkeit einer Ebene ändern oder ist nicht eindeutig.',
    '28-010':'Das Feld ist keiner eindeutig eigenen Kennzeichnung zugeordnet. Seine Leseposition ist nicht sicher.',
    '06-003':'Die vorhandenen Dokumentangaben können nicht eindeutig und getrennt ergänzt werden.'
  };
  const anchors=entryCandidates(d,f.condition).filter(a=>(!f.page||a.page===f.page)&&(!f.place.object||
    a.object===f.place.object||a.edit.object===f.place.object));
  return anchors.length===1?anchors[0]:refusal(reason[f.condition]??'Die gemeldete Angabe fehlt nicht oder kann nicht eindeutig und getrennt geändert werden.');
}

export function writeEntry(d,raw,e,v,at,allocate) {
  if(e.mode==='xmp-title'){
    const title=e.title??v;
    if(!title||looksLikePlaceholder(title))fail('Bitte einen aussagekräftigen Titel statt eines Platzhalters eingeben.');
    const m=metadata(d);
    if(!m||m.id!==e.object)fail('Der Titel hat keinen eindeutigen Platz in den Dokumentangaben.');
    const bytes=Buffer.from(m.source.slice(0,m.at)+titleXML(title,m.dcp,m.rdfp)+m.source.slice(m.at));
    const updated=xml(bytes);
    let removed=0;
    const walk=n=>{
      n.children=n.children.filter(ch=>{
        if(ch.uri!==dc||ch.local!=='title')return true;
        if(ch.children[0]?.children[0]?.text!==title)fail('Der Titel konnte nicht lesbar gespeichert werden.');
        removed++;return false;
      });
      n.children.forEach(walk);
    };
    walk(updated);
    if(removed!==1||!equal(m.tree,updated))fail('Zusätzlich zum Titel würden weitere Dokumentangaben geändert.');
    raw['obj:'+e.object].stream.data=bytes.toString('base64');
  }else if(e.mode.startsWith('layer-')){
    const obj=at(e.object), oc={...d.c.get(obj['/OCProperties'])}, entry=configSlots(d).find(x=>x.slot===e.slot);
    if(!entry)fail('Die Ansicht lässt sich nicht mehr finden.');
    const next={...entry.o};
    if(e.mode==='layer-name')next['/Name']='u:'+v;
    else delete next['/AS'];
    if(e.slot==='/D')oc['/D']=next;
    else {
      const configs=[...d.c.get(oc['/Configs'])];
      configs[e.slot]=next;
      oc['/Configs']=configs;
    }
    obj['/OCProperties']=oc;
  }else if(e.mode==='file-name'){
    const o=at(e.object);
    o[e.key]='u:'+e.value;
    o['/EF']={...d.c.get(o['/EF']),[e.key]:e.data};
  }else if(e.mode==='form'){
    const n=d.c.nodes.find(x=>x.ref===e.object);
    at(e.object)['/S']=roleFor(d,n,'/Form');
  }else if(e.mode==='widget-add'){
    linkAnnotation(d,e,at,allocate,'/Form');
  }else if(e.mode==='set'){
    at(e.object)[e.key]=e.value===null?'u:'+v:e.value;
  }else fail('Unbekannte Änderung einer Dokumentangabe.');
}

// Keep the full page-graph check. For the preflight comparison alone, undo
// exactly the approved non-content keys before comparing to the original.
export function entryPagePreflight(d,expected,selected) {
  const edits=selected.map(([a])=>a.edit).filter(e=>e.op==='easy-entry'&&(e.pageKey||e.mode==='widget-add'))
    .map(e=>e.mode==='widget-add'?{...e,key:'/StructParent'}:e);
  if(!edits.length)return expected;
  const restored={...expected};
  for(const e of edits){
    if(!['/Tabs','/Contents','/StructParent'].includes(e.key)||e.key==='/Contents'&&d.c.get(e.object)?.['/Subtype']!=='/Link'||
       e.key==='/StructParent'&&d.c.get(e.object)?.['/Subtype']!=='/Widget')
      fail('Eine Freigabe greift auf einen nicht vorgesehenen Seitenwert zu.');
    const k='obj:'+e.object, before=d.raw[k]?.value;
    const value={...restored[k].value};
    if(own(before,e.key))value[e.key]=before[e.key];
    else delete value[e.key];
    restored[k]={value};
  }
  return restored;
}
