import {pageBox} from '../pdf-guide/reader.mjs';
import {standard} from '../pdf-last-rules/lib/pdf.mjs';
import {tokenize} from '../pdf-guide/upstream/syntax.mjs';
import {dict, fail, list, ref} from './pdf.mjs';
import {canBindAnnotation, inbound, linkAnnotation, ordinaryTags} from './easy-entries.mjs';
import {canWriteNoteIds, headingLevel, isolated, nodeText, roleFor, skipNodes} from './finding-repairs.mjs';
import {readString} from './language.mjs';

const known=new Set(['01-007','02-001','02-002','09-002','09-004','09-005','09-006','14-006',
  '14-007','15-004','17-001','17-003','18-002','19-001','28-002']);
export const tagRules=Object.fromEntries([
  ['7.1-4','01-007'],['7.1-5','02-001'],['7.4.4-1','14-006'],['7.4.4-2','14-007'],['7.4.4-3','14-007'],
  ['7.18.1-1','28-002'],
  ...[3,4,5,6,7,8,9,10,11,12,13,14,15,16,36,37,38,39].map(i=>['7.2-'+i,'09-004']),
  ...[17,18,19,20,40].map(i=>['7.2-'+i,'09-005']),...[26,27,28].map(i=>['7.2-'+i,'09-006'])
]);
const blocks=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const table=new Set(['/Table','/THead','/TBody','/TFoot']);
const bare=new Set(['/Type','/S','/P','/Pg','/K']);
const leaves=n=>n.marks.length>0&&n.items.length===n.marks.length&&n.marks.every(m=>!m.artifact&&!m.children.length&&
  m.events.length&&m.events.every(e=>e.kind==='text'&&!e.clipped));
const short=s=>String(s??'').replace(/[\p{Cc}\p{Cf}]/gu,' ').trim().slice(0,180);
const no=reason=>({reason});
const level=n=>headingLevel(n?.role??'');
const simple=n=>n&&Object.keys(n.dict).every(k=>bare.has(k));
const cleanNode=(d,n)=>n?.ref&&isolated(d,n);
const plainParent=n=>n&&blocks.has(n.role);
const childrenOnly=n=>n&&n.items.length===n.children.length;
const userRoles=new Map([['Absatz','/P'],['Textteil','/Span'],['Zitat','/BlockQuote'],['Abschnitt','/Sect'],
  ...[1,2,3,4,5,6].map(i=>['Überschrift '+i,'/H'+i])]);
const levelOptions=[1,2,3,4,5,6].map(String);
const roles=d=>d.c.get(d.c.root?.['/RoleMap'])??{};
const names=d=>new Set([...standard,...Array.from({length:6},(_,i)=>'/H'+(i+1))]);
const plainKids=(d,n)=>list(d.c.get(n.dict['/K']));
const union=bs=>bs.length&&bs.every(Boolean)?[Math.min(...bs.map(b=>b[0])),Math.min(...bs.map(b=>b[1])),
  Math.max(...bs.map(b=>b[2])),Math.max(...bs.map(b=>b[3]))]:null;
const overlaps=(a,b)=>a&&b&&Math.min(a[2],b[2])>Math.max(a[0],b[0])&&Math.min(a[3],b[3])>Math.max(a[1],b[1]);
const titleNode=n=>short(nodeText(n));
const boxOf=(d,n)=>n?.page?pageBox(d.c.pages[n.page-1],n.box):null;
const candidate=(condition,object,page,box,title,before,after,edit,ask=null,options=null,targets=[object])=>({
  condition,object,page,box,title,before,after,ask,edit,targets,
  ...(options?{options}:{}),anchor:'easy-tag:'+condition+':'+object,kind:ask?'word':'clear',
  change:'Die Seitenanzeige bleibt gleich. Nur die Lesestruktur wird geändert.',
  certainty:'Die Stelle lässt sich prüfen. Sie entscheiden, ob die Änderung stimmt.'
});
const tableRow=n=>n?.role==='/TR'&&childrenOnly(n)&&n.children.length&&n.children.every(k=>['/TD','/TH'].includes(k.role));
const rowFits=(cells,pattern)=>{
  if(cells.length!==pattern.length||cells.length<2||!cells.every((n,i)=>n.page===cells[0].page&&n.box&&pattern[i].box&&
    Math.abs(n.box[0]-pattern[i].box[0])<24))return false;
  return cells.every((n,i)=>!i||n.box[0]>cells[i-1].box[2]-1)&&
    Math.min(...cells.map(n=>n.box[3]))>=Math.max(...cells.map(n=>n.box[1]))-2;
};
const regularCells=(d,cells)=>cells.every(n=>n.box&&cleanNode(d,n)&&!d.c.attributes(n).some(a=>
  ['/ColSpan','/RowSpan'].some(k=>a[k]!==undefined&&d.c.get(a[k])!==1)));

// Find the private number-tree leaf that owns a set of MCIDs. A revised
// backlink array is installed at that leaf, never modified through a share.
function mcidOwner(d,n) {
  const {c}=d, page=c.pages[n.page-1]?.ref, key=c.get(page)?.['/StructParents'];
  const backlinks=c.get(c.parentTree.get(key));
  if(!page||!Array.isArray(backlinks)||!n.marks.every(m=>m.scope===page&&backlinks[m.mcid]===n.ref))return null;
  const hits=[];
  function walk(r,depth=0){
    if(depth>32||!ref(r)||inbound(d,r)!==1)return;
    const t=c.get(r), nums=c.get(t?.['/Nums']);
    if(Array.isArray(nums)&&nums.some((x,i)=>i%2===0&&x===key))hits.push(r);
    for(const kid of list(c.get(t?.['/Kids'])))walk(kid,depth+1);
  }
  walk(c.root?.['/ParentTree']);
  return hits.length===1?{tree:hits[0],key,page}:null;
}

function artifactCandidates(d) {
  const out=[], {c}=d;
  const streams=new Set(d.rawJSON.pages.flatMap(p=>p.contents));
  for(const [k,v] of Object.entries(d.raw))if(v.stream?.dict?.['/Subtype']==='/Form')streams.add(k.slice(4));
  const pointNames=new Set();
  for(const stream of streams){
    try {
      const ts=[...tokenize(c.stream(stream))];
      ts.forEach((v,i)=>{if(v?.op==='DP'&&typeof ts[i-1]==='string')pointNames.add(ts[i-1]);});
    }catch{return [];}
  }
  for(const p of c.pages) for(const m of p.marks){
    if(!m.artifact||m.props?.['/Type']!=='/Pagination'||m.props['/Subtype']!==undefined||
      !m.box||m.children.length||c.marks.filter(x=>x.props===m.props).length!==1)continue;
    const props=Object.keys(d.raw).filter(k=>k.startsWith('obj:')&&d.raw[k].value===m.props).map(k=>k.slice(4));
    if(props.length!==1||inbound(d,props[0])!==1)continue;
    const [object]=props;
    let tokens;
    try {tokens=[...tokenize(c.stream(m.stream))];}catch{continue;}
    // The mark must use a name operand: changing an inline dictionary would
    // change the page stream. Refuse marked points as well.
    const begins=tokens.flatMap((t,i)=>['BMC','BDC'].includes(t?.op)?[i]:[]);
    const i=begins[m.ordinal-1];
    if(tokens[i]?.op!=='BDC'||tokens[i-2]!=='/Artifact'||typeof tokens[i-1]!=='string'||pointNames.has(tokens[i-1]))continue;
    const box=pageBox(p,m.box);
    if(!box||!(box[3]<.16||box[1]>.84))continue;
    const top=box[3]<.16;
    out.push(candidate('18-002',m.object,p.n,box,top?'Ist diese Stelle eine wiederkehrende Kopfzeile?':'Ist diese Stelle eine wiederkehrende Fusszeile?',
      'Die Art dieser wiederkehrenden Zeile ist nicht angegeben.',top?'Die Zeile ist als Kopfzeile gekennzeichnet.':'Die Zeile ist als Fusszeile gekennzeichnet.',
      {op:'easy-tag',mode:'artifact',object,key:'/Subtype',value:top?'/Header':'/Footer'}));
  }
  return out;
}

export function tagCandidates(d,condition) {
  if(!known.has(condition))return [];
  const {c}=d, root=d.raw.trailer.value['/Root'], out=[];
  const add=(...args)=>out.push(candidate(condition,...args));
  const targetOK=role=>!Object.hasOwn(roles(d),role);
  if(condition==='28-002'){
    if(!targetOK('/Annot'))return [];
    for(const o of c.objects){
      const n=o.node,p=c.pages[o.page-1],type=c.get(o.dict['/Subtype']);
      if(!['/Text','/FreeText','/FileAttachment','/Stamp','/Ink','/Highlight','/Underline','/Squiggly','/StrikeOut','/Caret','/Popup',
        '/Line','/Square','/Circle','/Polygon','/PolyLine'].includes(type)||!['/P','/Div','/Span'].includes(n.role)||
        n.items.length!==1||!cleanNode(d,n)||c.objects.filter(x=>x.object===o.object).length!==1||
        c.pages.flatMap(p=>p.annotations).filter(a=>a===o.object).length!==1||((o.dict['/F']??0)&2))continue;
      // Steckt die Stelle schon in einer Anmerkung, entstünde eine Anmerkung in der Anmerkung.
      let within=n.parent;
      while(within&&within.role!=='/Annot')within=within.parent;
      if(within)continue;
      const box=pageBox(p,c.get(o.dict['/Rect']));
      if(!box)continue;
      add(o.object,p.n,box,'Soll diese Stelle als Anmerkung gelesen werden?',
        'Die Anmerkung hängt an einer gewöhnlichen Kennzeichnung.','Das Programm erkennt sie als Anmerkung.',
        {op:'role',object:n.ref,role:'/Annot'},null,null,[o.object,n.ref]);
    }
    if(canBindAnnotation(d))for(const p of c.pages) for(const object of p.annotations){
      const o=c.get(object), rect=c.get(o?.['/Rect']), box=pageBox(p,rect);
      if(!box||o['/Subtype']!=='/FreeText'||((o['/F']??0)&2)||o['/StructParent']!==undefined||
         !readString(d,o['/Contents']).trim()||inbound(d,object)!==1||c.objects.some(x=>x.object===object))continue;
      const near=c.nodes.filter(n=>n.page===p.n&&plainParent(n.parent)&&n.box&&n.box[1]>=rect[3]&&n.box[1]-rect[3]<45&&
        Math.min(rect[2],n.box[2])-Math.max(rect[0],n.box[0])>(rect[2]-rect[0])*.65)
        .sort((a,b)=>a.box[1]-b.box[1]);
      const [prev,next]=near, row=prev?.parent;
      if(!prev||next&&next.box[1]-prev.box[1]<2||!childrenOnly(row)||!cleanNode(d,row)||!cleanNode(d,prev))continue;
      const insertion=row.children.indexOf(prev)+1, following=row.children[insertion];
      if(following?.page===p.n&&(!following.box||following.box[3]>rect[1]))continue;
      add(object,p.n,box,'Gehört die Anmerkung direkt nach «'+titleNode(prev)+'»?',
        'Die sichtbare Anmerkung steht nicht in der Lesereihenfolge.','Die Anmerkung wird nach dieser Stelle gelesen.',
        {op:'easy-tag',mode:'annot-add',object,row:row.ref,after:prev.ref,page:p.ref});
    }
    return out;
  }
  if(!ordinaryTags(d))return [];
  if(condition==='01-007'){
    const m=c.get(c.catalog['/MarkInfo']);
    if(ref(root)&&inbound(d,root)===1&&dict(m)&&c.get(m['/Suspects'])===true){
      add(root,1,null,'Haben Sie die Lesestruktur geprüft und ist die Warnmarke überholt?',
        'Die Datei markiert ihre Kennzeichnungen als fraglich.','Die Warnmarke ist ausgeschaltet. Das ist keine Bestätigung der Barrierefreiheit.',
        {op:'easy-tag',mode:'suspects',object:root},null,null,[root,c.catalog['/MarkInfo']]);
    }
    return out;
  }
  if(condition==='18-002')return artifactCandidates(d);
  const legal=names(d);
  for(const n of c.nodes) {
    if(!n.box||!cleanNode(d,n)||!n.page&&condition!=='09-004')continue;
    const p=n.parent, box=boxOf(d,n), label=titleNode(n), i=p?.children.indexOf(n)??-1;
    if(!box&&condition!=='09-004')continue;
    if(['02-001','02-002'].includes(condition)){
      // Circular mappings remain the separate 02-003 repair. A custom name
      // is never globally repointed here.
      if(legal.has(n.rawRole)||!leaves(n)||!label||!(plainParent(p)||p?.role==='/P')||
        (condition==='02-001'?(legal.has(n.role)||Object.hasOwn(roles(d),n.role)):
          (n.rawRole===n.role||!legal.has(n.role))))continue;
      const options=[...userRoles].filter(([,r])=>targetOK(r)&&r!==n.role&&
        (p?.role==='/P'?r==='/Span':r!=='/Span')).map(([word])=>word);
      if(options.length)add(n.ref,n.page,box,'Welche Funktion hat «'+label+'»?',
        condition==='02-001'?'Diese Stelle hat keine verständliche Kennzeichnung.':'Diese Stelle wird mit ihrer bisherigen Funktion gelesen.',
        'Nur diese Stelle bekommt die gewählte Kennzeichnung.',{op:'easy-tag',mode:'choose-role',object:n.ref},'Funktion',options);
    }else if(condition==='09-002'){
      let outer=p, grand=p?.parent;
      const outOfList=level(n)&&p?.role==='/LBody'&&p.items.at(-1)===n&&p.parent?.role==='/LI'&&
        p.parent.items.at(-1)===p&&p.parent.parent?.role==='/L'&&p.parent.parent.items.at(-1)===p.parent&&
        cleanNode(d,p.parent)&&cleanNode(d,p.parent.parent);
      if(outOfList){outer=p.parent.parent;grand=outer.parent;}
      const note=p?.role==='/Note'&&n.role==='/P'&&p.children.length===2&&i===1&&childrenOnly(p)&&
        /^(?:\(\d+\)|\[\d+\]|[¹²³⁴⁵⁶⁷⁸⁹]+)/u.test(nodeText(p.children[0]))&&
        p.children[0].box?.[1]>n.box[3]&&/^\p{Lu}[\p{L} -]+:\s/u.test(label);
      const found=outOfList||note||level(p)&&n.role==='/Table'&&p.marks.length>0&&p.items.at(-1)===n||
        p?.role==='/BlockQuote'&&n.role==='/P'&&p.children.length===2&&i===1&&!p.marks.length;
      if(!found||!plainParent(grand)||!cleanNode(d,p)||!cleanNode(d,grand)||!childrenOnly(grand)||
         n.page!==p.page||(p===outer?[p]:[p,p.parent,outer]).some(w=>['/Lang','/ActualText','/Alt'].some(k=>w.dict[k]!==undefined)))continue;
      add(n.ref,n.page,box,'Soll '+(outOfList?'die Überschrift nach der Liste':note?'dieser Absatz nach der Anmerkung':
        n.role==='/Table'?'die Tabelle nach statt in der Überschrift':'dieser Absatz nach statt im Zitat')+' gelesen werden?',
        'Die Stelle ist in einem anderen Element verschachtelt.','Die Stelle folgt danach als eigenes Element.',
        {op:'easy-tag',mode:'move-after',object:n.ref,from:p.ref,into:grand.ref,after:outer.ref});
    }else if(condition==='09-004'){
      if(table.has(n.role)&&childrenOnly(n)&&targetOK('/TR')){
        const kids=n.children;
        const bad=kids.filter(x=>['/TD','/TH'].includes(x.role));
        if(!bad.length||!regularCells(d,bad))continue;
        const pattern=kids.find(tableRow)?.children??n.parent?.children.find(x=>x!==n&&table.has(x.role))?.children.find(tableRow)?.children;
        const first=kids.indexOf(bad[0]);
        if(!pattern||!rowFits(bad,pattern)||!bad.every((x,j)=>kids[first+j]===x))continue;
        const area=pageBox(d.c.pages[bad[0].page-1],union(bad.map(x=>x.box)));
        add(n.ref,bad[0].page,area,'Gehören diese Zellen zu einer Tabellenzeile?',
          'Diese Zellen liegen ohne Tabellenzeile in der Tabelle.','Die Zellen stehen zusammen in einer Tabellenzeile.',
          {op:'easy-tag',mode:'wrap',object:n.ref,role:'/TR',kids:bad.map(x=>x.ref)},null,null,[n.ref,...bad.map(x=>x.ref)]);
      }else if(tableRow(n)&&plainParent(p)&&cleanNode(d,p)&&childrenOnly(p)){
        const dest=p.children[i-1], rows=dest?.children;
        if(dest?.role!=='/Table'||!childrenOnly(dest)||!rows.every(tableRow)||!cleanNode(d,dest)||
          !regularCells(d,n.children)||!rowFits(n.children,rows.at(-1).children))continue;
        add(n.ref,n.page,box,'Gehört diese Zeile zur direkt davor liegenden Tabelle?',
          'Die Tabellenzeile steht ausserhalb der Tabelle.','Die Zeile steht am Ende derselben Tabelle.',
          {op:'easy-tag',mode:'move-last',object:n.ref,from:p.ref,into:dest.ref});
      }
    }else if(condition==='09-005'){
      if(n.role==='/P'&&p?.role==='/L'&&leaves(n)&&simple(n)&&n.marks.length>=2&&
        targetOK('/LI')&&targetOK('/Lbl')&&targetOK('/LBody')&&
        /^(?:[•◦▪‣–-]|\d{1,6}[.)])$/u.test(short(n.marks[0].events.map(e=>e.text).join(' ')))&&
        p.children.some(x=>x.role==='/LI'&&x.children[0]?.role==='/Lbl'&&x.children[1]?.role==='/LBody')){
        const slot=mcidOwner(d,n), kids=plainKids(d,n);
        if(!slot||kids.length!==n.marks.length||kids.some((k,i)=>c.get(k)!==n.marks[i].mcid&&
          c.get(k)?.['/MCID']!==n.marks[i].mcid))continue;
        add(n.ref,n.page,box,'Ist «'+label+'» ein Punkt dieser Liste?',
          'Der Absatz steht ohne Listenpunkt in der Liste.','Das getrennt markierte Listenzeichen und der Text bilden einen Listenpunkt.',
          {op:'easy-tag',mode:'list-item',object:n.ref,kids,mcids:n.marks.map(m=>m.mcid),...slot},null,null,[n.ref,p.ref]);
      }else if(n.role==='/LI'&&plainParent(p)&&cleanNode(d,p)&&childrenOnly(p)){
        const dest=p.children[i-1];
        if(dest?.role==='/L'&&childrenOnly(dest)&&cleanNode(d,dest)&&n.page===dest.page&&
           n.children.some(k=>k.role==='/LBody')&&dest.children.some(k=>k.role==='/LI')){
          add(n.ref,n.page,box,'Gehört dieser Punkt zur direkt davor liegenden Liste?',
            'Der Listenpunkt steht ausserhalb der Liste.','Der Listenpunkt steht am Ende derselben Liste.',
            {op:'easy-tag',mode:'move-last',object:n.ref,from:p.ref,into:dest.ref});
        }else if(targetOK('/L')&&p.children.length===1&&childrenOnly(n)&&n.children.length===2&&
          n.children[0].role==='/Lbl'&&n.children[1].role==='/LBody'&&/^[•◦▪‣–-]$/u.test(titleNode(n.children[0]))){
          add(n.ref,n.page,box,'Soll dieser bereits getrennte Listenpunkt in einer Liste stehen?',
            'Der Punkt hat ein Zeichen und Text, aber keine Liste.','Der Punkt steht in einer Liste.',
            {op:'easy-tag',mode:'wrap',object:p.ref,role:'/L',kids:[n.ref],attrs:{'/O':'/List','/ListNumbering':'/Disc'}});
        }
      }
    }else if(condition==='09-006'){
      if(['/P','/Span','/Div'].includes(n.role)&&p?.role==='/TOC'&&targetOK('/TOCI')&&
        (leaves(n)||childrenOnly(n)&&n.children.length===1&&['/Link','/Reference'].includes(n.children[0].role))&&
        p.children.some(x=>x.role==='/TOCI')){
        const edit=leaves(n)?(cleanNode(d,p)&&childrenOnly(p)?
          {op:'easy-tag',mode:'wrap',object:p.ref,role:'/TOCI',kids:[n.ref]}:null):
          {op:'role',object:n.ref,role:'/TOCI'};
        if(!edit)continue;
        add(n.ref,n.page,box,'Ist «'+label+'» ein Eintrag im Inhaltsverzeichnis?',
          'Ein gewöhnlicher Absatz steht im Inhaltsverzeichnis.','Die Stelle ist als Eintrag im Inhaltsverzeichnis gekennzeichnet.',
          edit,null,null,[n.ref,p.ref]);
      }else if(n.role==='/TOCI'&&plainParent(p)&&childrenOnly(p)&&cleanNode(d,p)&&targetOK('/TOC')&&
        p.children[i-1]?.role!=='/TOCI'){
        const group=p.children.slice(i).filter((x,j,a)=>a.slice(0,j+1).every(y=>y.role==='/TOCI'));
        if(group.length<2||group.some(x=>x.page!==n.page||!cleanNode(d,x)||!x.box))continue;
        add(n.ref,n.page,pageBox(c.pages[n.page-1],union(group.map(x=>x.box))),'Bilden diese Einträge ein Inhaltsverzeichnis?',
          'Die Einträge stehen ohne gemeinsamen Rahmen.','Die Einträge stehen zusammen in einem Inhaltsverzeichnis.',
          {op:'easy-tag',mode:'wrap',object:p.ref,role:'/TOC',kids:group.map(x=>x.ref)},null,null,[n.ref,p.ref,...group.map(x=>x.ref)]);
      }
    }else if(condition==='14-006'){
      if(n.role!=='/H'||!plainParent(p)||!childrenOnly(p)||!cleanNode(d,p)||!targetOK('/Sect')||
        p.children.filter(x=>x.role==='/H')[1]!==n)continue;
      const cut=p.children.findIndex((x,j)=>j>i&&x.role==='/H');
      const group=p.children.slice(i,cut===-1?undefined:cut);
      if(group.some((x,j)=>x.page!==n.page||!cleanNode(d,x)||j&&x.role!=='/P'))continue;
      add(n.ref,n.page,box,'Beginnt mit «'+label+'» ein eigener Abschnitt?',
        'Mehrere gleichartige Überschriften stehen im selben Abschnitt.','Diese Überschrift und der zugehörige Text erhalten einen eigenen Abschnitt.',
        {op:'easy-tag',mode:'wrap',object:p.ref,role:'/Sect',kids:group.map(x=>x.ref)},null,null,[n.ref,p.ref]);
    }else if(condition==='14-007'){
      if(n.role!=='/H'||!plainParent(p)||!leaves(n)||!c.nodes.some(x=>level(x)))continue;
      const options=levelOptions.filter(v=>targetOK('/H'+v));
      if(options.length)add(n.ref,n.page,box,'Welche Ebene hat «'+label+'»?',
        'Die Überschrift hat keine Nummer, andere Überschriften sind nummeriert.','Diese Überschrift erhält die von Ihnen gewählte Ebene.',
        {op:'heading',object:n.ref},'Überschriftenebene',options);
    }else if(condition==='15-004'){
      const row=n.children[0];
      if(n.role==='/Table'&&simple(n)&&plainParent(p)&&childrenOnly(p)&&cleanNode(d,p)&&childrenOnly(n)&&n.children.length===1&&
         tableRow(row)&&simple(row)&&cleanNode(d,row)&&row.children.length===2&&
         row.children.every(x=>x.role==='/TD'&&x.page===n.page&&simple(x)&&cleanNode(d,x)&&childrenOnly(x)&&x.children.length===1&&
           x.children[0].role==='/P'&&simple(x.children[0])&&cleanNode(d,x.children[0])&&leaves(x.children[0]))&&
         row.children[0].box?.[2]<row.children[1].box?.[0]){
        add(n.ref,n.page,box,'Sind das zwei Textabsätze statt einer Tabelle?',
          'Zwei getrennte Absätze werden als Tabellenzellen angesagt.','Beide werden in gleicher Reihenfolge als Absätze gelesen.',
          {op:'easy-tag',mode:'prose-children',object:n.ref,into:p.ref,kids:row.children.map(x=>x.children[0].ref)});
        continue;
      }
      if(n.role!=='/Table'||!simple(n)||!plainParent(p)||!childrenOnly(p)||!cleanNode(d,p)||!childrenOnly(n)||
         n.children.length<2||!targetOK('/P')||!targetOK('/Div')||
         !n.children.every(r=>tableRow(r)&&simple(r)&&cleanNode(d,r)&&r.children.length===1))continue;
      const cells=n.children.map(r=>r.children[0]);
      if(cells.some((x,i)=>{
        if(x.page!==n.page||!cleanNode(d,x)||!leaves(x))return true;
        if(simple(x)&&x.role==='/TD')return false;
        const attr=d.c.get(x.dict['/A']);
        return i!==0||x.role!=='/TH'||Object.keys(x.dict).some(k=>!bare.has(k)&&k!=='/A')||
          !dict(attr)||Object.keys(attr).length!==2||attr['/O']!=='/Table'||attr['/Scope']!=='/Column';
      }))continue;
      add(n.ref,n.page,box,'Ist das gewöhnlicher Text statt einer Tabelle?',
        'Der Text ist als einspaltige Tabelle gekennzeichnet.','Die Textzeilen werden als Absätze gelesen.',
        {op:'easy-tag',mode:'prose',object:n.ref,rows:n.children.map(x=>x.ref),kids:cells.map(x=>x.ref)});
    }else if(condition==='17-001'){
      if(!['/Span','/P'].includes(n.role)||!leaves(n)||!targetOK('/Formula')||!label||
        !(plainParent(p)||p?.role==='/P')||!/[=×÷∑√≈≤≥]/u.test(label))continue;
      const current=short(readString(d,n.dict['/Alt']));
      add(n.ref,n.page,box,current?'Soll «'+label+'» als Formel gelesen werden?':'Wie soll die Formel «'+label+'» vorgelesen werden?',
        'Die Formel ist als gewöhnlicher Text gekennzeichnet.','Die Stelle ist eine Formel mit einer vollständigen Beschreibung.',
        {op:'easy-tag',mode:'formula-role',object:n.ref,preserve:!!current},current?null:'Formel in Worten');
    }else if(condition==='19-001'){
      if(!['/P','/Div'].includes(n.role)||!plainParent(p)||!leaves(n)||
        !/^(?:\[\d+\]|\(\d+\)|\d+[.)]|[¹²³⁴⁵⁶⁷⁸⁹]+)\s+\S/u.test(label)||
        !targetOK('/Note')||n.dict['/ID']!==undefined||!canWriteNoteIds(d))continue;
      add(n.ref,n.page,box,'Soll «'+label+'» als Anmerkung gelesen werden?',
        'Gewöhnlicher Text ohne Kennung.','Eine Anmerkung mit der von Ihnen gewählten eindeutigen Kennung.',
        {op:'easy-tag',mode:'note-role',object:n.ref},'Neue Kennung, zum Beispiel notiz-1');
    }
  }
  return out;
}

export function proposeTag(d,f) {
  if(!known.has(f.condition))return null;
  const hits=tagCandidates(d,f.condition).filter(a=>(!f.page||a.page===f.page)&&
    (!f.place.object||a.targets.includes(f.place.object))&&(!f.place.box||!a.box||overlaps(f.place.box,a.box)));
  if(hits.length===1)return hits[0];
  if(f.condition==='19-001')return null; // Existing ID-preserving repair.
  if(f.condition==='18-002')return no('Die Kopf- oder Fusszeile hat keine eigene getrennte Eigenschaftsliste. Ihr Seiteninhalt bleibt unverändert.');
  if(f.condition==='09-005')return no('Listenkennzeichen und Text sind nicht eindeutig getrennt, oder die Stelle gehört keiner klaren Liste an. Die Seite bleibt unverändert.');
  if(f.condition==='17-003')return no('Die Formel braucht eine geprüfte Zuordnung für ihre Zeichen. Eine blosse Änderung der Kennzeichnung reicht nicht.');
  return no('Die Stelle lässt sich nicht eindeutig und ohne Änderung am Seiteninhalt reparieren.');
}

function kids(d,obj){return list(d.c.get(obj['/K'])).slice();}
export function writeTag(d,e,v,at,allocate) {
  const obj=at(e.object), n=d.c.nodes.find(x=>x.ref===e.object);
  if(e.mode==='suspects')obj['/MarkInfo']={...d.c.get(obj['/MarkInfo']),'/Suspects':false};
  else if(e.mode==='artifact')obj[e.key]=e.value;
  else if(e.mode==='annot-add')linkAnnotation(d,e,at,allocate,'/Annot');
  else if(e.mode==='choose-role'){
    const target=userRoles.get(v);
    if(!target)fail('Diese Funktion wird nicht angeboten.');
    const old=new Set(skipNodes(d.c.nodes));
    if(skipNodes(d.c.nodes,x=>x===n?target:x.role).some(x=>!old.has(x)))
      fail('Diese Überschriftenebene würde einen neuen Sprung ergeben.');
    obj['/S']=roleFor(d,n,target);
  }else if(e.mode==='move-last'||e.mode==='move-after'){
    const from=at(e.from), into=at(e.into), source=kids(d,from), dest=kids(d,into);
    const i=source.indexOf(e.object), j=e.mode==='move-last'?dest.length:dest.indexOf(e.after)+1;
    if(i<0||(e.mode==='move-after'&&j===0))fail('Die Nachbarn stimmen nicht mehr mit dem Plan überein.');
    source.splice(i,1);dest.splice(j,0,e.object);
    from['/K']=source;into['/K']=dest;obj['/P']=e.into;
  }else if(e.mode==='wrap'){
    const source=kids(d,obj),from=e.kids, first=source.indexOf(from[0]);
    if(first<0||!from.every((r,i)=>source[first+i]===r))fail('Die Gruppe steht nicht mehr an derselben Stelle.');
    const r=allocate({'/Type':'/StructElem','/S':e.role,'/P':e.object,'/K':e.kids,...(e.attrs?{'/A':e.attrs}:{})});
    for(const k of e.kids)at(k)['/P']=r;
    source.splice(first,e.kids.length,r);
    obj['/K']=source;
  }else if(e.mode==='prose'){
    obj['/S']='/Div';
    for(const r of e.rows)at(r)['/S']='/Div';
    for(const k of e.kids){const cell=at(k);cell['/S']='/P';delete cell['/A'];}
  }else if(e.mode==='prose-children'){
    const host=at(e.into), source=kids(d,host), first=source.indexOf(e.object);
    if(first<0)fail('Die Textgruppe steht nicht mehr an derselben Stelle.');
    source.splice(first,1,...e.kids);host['/K']=source;
    for(const k of e.kids)at(k)['/P']=e.into;
  }else if(e.mode==='formula-role'){
    obj['/S']=roleFor(d,n,'/Formula');
    if(!e.preserve){obj['/Alt']='u:'+v;delete obj['/ActualText'];}
  }else if(e.mode==='note-role')obj['/S']=roleFor(d,n,'/Note');
  else if(e.mode==='list-item'){
    const tree=at(e.tree), nums=[...d.c.get(tree['/Nums'])];
    const i=nums.findIndex((x,i)=>i%2===0&&x===e.key);
    if(i<0)fail('Die Zuordnung der Listenstücke fehlt.');
    const existing=d.c.get(nums[i+1]), backlinks=Array.isArray(nums[i+1])&&nums[i+1]!==existing?
      [...nums[i+1]]:[...existing];
    const common={'/Type':'/StructElem','/P':e.object,'/Pg':e.page};
    const lbl=allocate({...common,'/S':'/Lbl','/K':e.kids[0]});
    const body=allocate({...common,'/S':'/LBody','/K':e.kids.slice(1)});
    for(const [j,m] of e.mcids.entries()){
      if(backlinks[m]!==e.object)fail('Zwei Freigaben ändern dasselbe Listenstück.');
      backlinks[m]=j===0?lbl:body;
    }
    nums[i+1]=backlinks;tree['/Nums']=nums;obj['/S']='/LI';obj['/K']=[lbl,body];
  }else fail('Unbekannte Änderung der Kennzeichnung.');
}
export function noteChoices(d,selected) {
  return selected.map(([a,v])=>{
    if(a.edit.op!=='easy-tag'||a.edit.mode!=='note-role')return [a,v];
    return [{...a,edit:{...a.edit,op:'note-id'}},v];
  });
}
export function tagPagePreflight(d,expected,selected) {
  const artifacts=selected.map(([a])=>a.edit).filter(e=>e.op==='easy-tag'&&['artifact','annot-add'].includes(e.mode));
  if(!artifacts.length)return expected;
  const restored={...expected};
  for(const e of artifacts){
    if(e.mode==='artifact'&&(e.key!=='/Subtype'||!['/Header','/Footer'].includes(e.value)))fail('Die Art der Zeile ist nicht zulässig.');
    if(e.mode==='annot-add'&&d.c.get(e.object)?.['/Subtype']!=='/FreeText')fail('Die Anmerkung kann nicht zugeordnet werden.');
    const k='obj:'+e.object,value={...expected[k].value};
    delete value[e.mode==='artifact'?'/Subtype':'/StructParent'];restored[k]={value};
  }
  return restored;
}
