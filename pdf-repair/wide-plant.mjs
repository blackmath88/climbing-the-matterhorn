import {isDeepStrictEqual as equal} from 'node:util';
import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {dict, list, ref, fail} from './pdf.mjs';
import {parentEntry, pageMark, picture, writeBacklinks} from './page-repairs.mjs';
import {tableGrid} from './page-table.mjs';
import {titleSlot} from './title.mjs';

// Each candidate holds a single fault and a location, not a repair recipe.
// Neither the original nor the choice is passed to the production planner.
export const kinds = Object.freeze({
  Zelle:'09-004', Tabellenzeile:'09-004', Listenpunkt:'09-005', Verzeichniseintrag:'09-006',
  Zeilenkopf:'15-001', Spaltenkopf:'15-002', Kopfbezug:'15-005',
  Link:'28-011', Feld:'28-010', Spaltenfolge:'09-001', Bildfolge:'09-001',
  Ebene:'14-003', Rolle:'02-002', Legende:'13-003',
  BildImTitel:'09-002', ListeAlsAbsatz:'09-005', ZeichenImListentext:'01-006',
  Ungemarkiert:'01-005', SchmuckImAbsatz:'01-003',
  DoppelteKennung:'19-004', Druckfeld:'24-001', Dateititel:'06-004', Bildtext:'13-008',
  Herausgeber:'06-002', Bildbeschreibung:'13-004', Überschrift:'14-001',
  Dokumentsprache:'11-006', Textsprache:'11-001', Notizkennung:'19-003',
  Tastaturfolge:'28-008', Kopfrichtung:'15-003', Linkbeschreibung:'28-012',
});

export const obj=(raw,r)=>raw['obj:'+r]?.value;
const rect=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[0]<b[2]&&b[1]<b[3];
const hull=(...bs)=>bs.every(rect)?[Math.min(...bs.map(b=>b[0])),Math.min(...bs.map(b=>b[1])),
  Math.max(...bs.map(b=>b[2])),Math.max(...bs.map(b=>b[3]))]:null;
const intersect=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
const xGap=(a,b)=>a[2]<=b[0]||b[2]<=a[0];
const groups=new Set(['/THead','/TBody','/TFoot']);
const heading=n=>Number(n?.role.match(/^\/H([1-6])$/)?.[1]??0);
const drop=(raw,r,key)=>{delete obj(raw,r)[key];};
const set=(raw,r,key,value)=>{obj(raw,r)[key]=value;};
function kids(d,n){
  if(!n?.ref)return null;
  const raw=list(d.c.get(n.dict['/K']));
  return raw.length===n.items.length?raw:null;
}
function setKids(raw,n,ks){
  set(raw,n.ref,'/K',ks.length===1&&!Array.isArray(n.dict['/K'])?ks[0]:ks);
}
function move(d,raw,n,from,into,index){
  const a=kids(d,from),b=kids(d,into),i=a.indexOf(n.ref);
  if(i<0||b.includes(n.ref))fail('Die Pflanzstelle fehlt in der Lesestruktur.');
  setKids(raw,from,a.filter(k=>k!==n.ref));
  setKids(raw,into,[...b.slice(0,index),n.ref,...b.slice(index)]);
  set(raw,n.ref,'/P',into.ref);
}
function replaceAttr(raw,n,a,key){
  const next={...a.table};
  delete next[key];
  const attrs=[...a.entries];attrs[a.owner]=next;
  set(raw,n.ref,'/A',a.wasArray?attrs:next);
}
function changeStream(raw,r,edits){
  const stream=raw['obj:'+r].stream;
  let bytes=Buffer.from(stream.data,'base64');
  for(const [a,b,s] of edits.sort((x,y)=>y[0]-x[0]))bytes=Buffer.concat([
    bytes.subarray(0,a),Buffer.from(s,'latin1'),bytes.subarray(b)]);
  stream.data=bytes.toString('base64');
}
const around=(m,s='')=>[[m.o.start,m.o.end,s],[m.end.start,m.end.end,'']];
const knownMark=(d,m)=>{
  try{
    const t=pageMark(d,m);
    return !t.form&&!t.mark.parent&&!t.mark.children.length?t:null;
  }catch{return null;}
};
function changeNumberTree(d,raw,tree,key,value){
  const matches=[];
  function visit(r,path){
    if(path.includes(r)||path.length>24||!ref(r))return;
    const n=obj(raw,r), ns=d.c.get(n?.['/Nums']);
    if(Array.isArray(ns))for(let i=0;i<ns.length;i+=2)if(ns[i]===key)matches.push([n,ns,i]);
    for(const k of list(d.c.get(n?.['/Kids'])))visit(k,[...path,r]);
  }
  visit(tree,[]);
  if(matches.length!==1)fail('Der Eintrag für das Objekt ist nicht eindeutig.');
  const [[n,a,i]]=matches;
  n['/Nums']=a.map((v,j)=>j===i+1?value:v);
}
function removableNumber(d,key){
  const tree=d.c.root['/ParentTree'], node=d.c.get(tree), nums=d.c.get(node?.['/Nums']);
  if(!Array.isArray(nums)||node['/Kids']!==undefined||node['/Limits']!==undefined||
     nums.filter((v,i)=>i%2===0&&v===key).length!==1)return null;
  return raw=>{
    const root=obj(raw,d.c.catalog['/StructTreeRoot']), dest=ref(tree)?obj(raw,tree):root['/ParentTree'];
    const at=nums.findIndex((v,i)=>i%2===0&&v===key);
    dest['/Nums']=[...nums.slice(0,at),...nums.slice(at+2)];
  };
}
function xmpChange(raw,id,source){
  raw['obj:'+id].stream.data=Buffer.from(source,'utf8').toString('base64');
}

export function candidates(d){
  const {c}=d,out=[];
  const root=c.catalog['/StructTreeRoot'], catalog=d.raw.trailer.value['/Root'];
  const mapped=c.get(c.root?.['/RoleMap']);
  const nodes=c.nodes.filter(n=>n.ref);
  function add(kind,n,apply,{page=n?.page,box=n?.box,object=n?.ref,variant='',choice}={}){
    const area=page&&picture(c.pages[page-1],box);
    if(!object&&!area&&page)return;
    out.push({kind,condition:kinds[kind],page:page||null,box:area||null,object:object??null,variant,choice,apply});
  }
  function keyed(kind,n,key){
    const v=c.get(n.dict[key]), value=pdfString(v);
    if(value)add(kind,n,raw=>drop(raw,n.ref,key),{choice:{text:value}});
  }
  for(const n of nodes){
    const p=n.parent, ks=kids(d,n), ps=kids(d,p), i=ps?.indexOf(n.ref)??-1, h=heading(n);
    const box=n.box;
    if(n.rawRole===n.role&&n.role==='/Figure'){
      keyed('Bildbeschreibung',n,'/Alt');
      if(n.marks.some(m=>m.events.some(e=>['image','path'].includes(e.kind)))){
        keyed('Bildtext',n,'/ActualText');
        const text=pdfString(c.get(n.dict['/ActualText']));
        if(text&&n.dict['/Alt']===undefined)add('Bildtext',n,raw=>{
          drop(raw,n.ref,'/ActualText');set(raw,n.ref,'/Alt','u:'+text);
        },{variant:'als-beschreibung',choice:{text}});
      }
    }
    if(n.role==='/Note')keyed('Notizkennung',n,'/ID');
    if(n.role==='/Span'&&n.marks.length)keyed('Textsprache',n,'/Lang');
    if(n.role==='/Form'){
      const before=c.get(n.dict['/A']), as=list(before);
      const hits=as.filter(a=>c.get(a)?.['/O']==='/PrintField');
      if(hits.length===1&&pdfString(c.get(c.get(hits[0])['/Desc'])))add('Druckfeld',n,raw=>{
        const remaining=as.filter(a=>a!==hits[0]);
        if(remaining.length)set(raw,n.ref,'/A',Array.isArray(before)?remaining:remaining[0]);
        else drop(raw,n.ref,'/A');
      },{choice:{text:pdfString(c.get(c.get(hits[0])['/Desc']))}});
    }
    if(h&&n.rawRole===n.role&&rect(box)&&!Object.hasOwn(mapped??{},'/P')){
      add('Überschrift',n,raw=>set(raw,n.ref,'/S','/P'),{choice:{heading:n.role},variant:n.role});
      const prev=nodes.slice(0,nodes.indexOf(n)).findLast(k=>heading(k));
      if(h<6&&heading(prev)===h&&prev.page===n.page&&!Object.hasOwn(mapped??{},'/H'+(h+1)))
        add('Ebene',n,raw=>set(raw,n.ref,'/S','/H'+(h+1)),{choice:{heading:n.role},variant:n.role});
    }
    if(n.role==='/Caption'&&n.rawRole===n.role&&(p?.role==='/Figure'||
       p?.children.some(k=>k!==n&&k.page===n.page&&k.role==='/Figure'))&&rect(box))
      add('Legende',n,raw=>set(raw,n.ref,'/S','/P'),{variant:p.role});
    if(ks&&n.role==='/Table'){
      const g=tableGrid(d,n);
      if(g)for(const {n:k,a,r,c:col,rs,cs,group} of g.cells){
        const row=k.parent, rk=kids(d,row), host=row.parent;
        const span=g.cells.some(x=>x.rs>1||x.cs>1);
        const variant=[span?'verbunden':'einfach',col===0?'erste':'weitere',k.role,group].join('/');
        if(k.rawRole===k.role&&rect(k.box)&&rk?.length>1&&kids(d,host)?.includes(row.ref))
          add('Zelle',k,raw=>move(d,raw,k,row,host,kids(d,host).indexOf(row.ref)+1),{variant});
        if(k.rawRole==='/TH'&&rect(k.box)){
          const scope=c.get(a.table['/Scope']), id=pdfString(c.get(k.dict['/ID']));
          const refs=id?g.cells.filter(other=>list(c.get(other.a.table['/Headers'])).some(v=>pdfString(c.get(v))===id)):[];
          const inferred=!scope&&refs.length?(refs.every(x=>x.r>=r&&x.r+x.rs<=r+rs&&x.c>=col+cs)?'/Row':
            refs.every(x=>x.c>=col&&x.c+x.cs<=col+cs&&x.r>=r+rs)?'/Column':null):null;
          if(['/Row','/Column'].includes(scope??inferred))add((scope??inferred)==='/Row'?'Zeilenkopf':'Spaltenkopf',k,
            raw=>set(raw,k.ref,'/S','/TD'),{variant:[variant,rs,cs].join('/')});
          if(scope)add('Kopfrichtung',k,raw=>replaceAttr(raw,k,a,'/Scope'),{choice:{scope},variant});
        }
        if(span&&k.role==='/TD'&&Array.isArray(c.get(a.table['/Headers'])))
          add('Kopfbezug',k,raw=>replaceAttr(raw,k,a,'/Headers'),{variant:[r===g.headRows,col,group].join('/')});
      }
    }
    if(ks&&n.children.length===ks.length){
      for(let j=0;j<ks.length-1;j++){
        const a=n.children[j];
        if(a.role!=='/Figure'||!rect(a.box))continue;
        const caption=k=>k?.role==='/Caption'&&k.page===a.page&&rect(k.box);
        const k=j+(caption(n.children[j+1])?2:1), b=n.children[k];
        if(b?.role!=='/Figure'||b.page!==a.page||!rect(b.box)||intersect(a.box,b.box))continue;
        const end=k+(caption(n.children[k+1])?2:1);
        add('Bildfolge',a,raw=>setKids(raw,n,[...ks.slice(0,j),...ks.slice(j+1,end),ks[j],...ks.slice(end)]),
          {box:a.box,variant:String(end-j),choice:{refs:ks}});
      }
    }
    if(i>=0&&ks&&rect(box)&&p.ref){
      for(const [kind,role,up] of [['Listenpunkt','/LI','/L'],['Verzeichniseintrag','/TOCI','/TOC'],['Tabellenzeile','/TR','/Table']]){
        const outer=groups.has(p.role)&&up==='/Table'?p.parent:p;
        const host=outer?.parent, hs=kids(d,host);
        if(n.role!==role||outer?.role!==up||!hs?.includes(outer.ref)||ps.length<2)continue;
        const edge=i===0?'Anfang':i===ps.length-1?'Ende':'Mitte';
        add(kind,n,raw=>move(d,raw,n,p,host,hs.indexOf(outer.ref)+(i===0?0:1)),{variant:edge+'/'+p.role});
      }
      const next=p.items[i+1];
      if(n.role==='/Figure'&&!heading(p.items[i-1])&&!heading(next)&&
         next?.role==='/Caption'&&next.page===n.page){
        const title=p.items.slice(0,i).findLast(k=>k?.items&&heading(k)&&k.page===n.page&&kids(d,k));
        if(title&&rect(title.box)&&!intersect(box,title.box)){
          add('BildImTitel',n,raw=>move(d,raw,n,p,title,kids(d,title).length),{variant:'nach-abschnitt'});
          if(kids(d,p)?.includes(next.ref)&&rect(next.box)&&!intersect(box,next.box))
            add('BildImTitel',n,raw=>{
              setKids(raw,p,ps.filter(k=>k!==n.ref&&k!==next.ref));
              setKids(raw,title,[...kids(d,title),n.ref,next.ref]);
              set(raw,n.ref,'/P',title.ref);
              set(raw,next.ref,'/P',title.ref);
            },{variant:'mit-legende'});
        }
      }
      if(next?.ref&&next.page===n.page&&rect(next.box)&&ps[i+1]===next.ref){
        const cols=['/Div','/Sect','/P'].includes(n.role)&&['/Div','/Sect','/P'].includes(next.role)&&
          xGap(box,next.box)&&Math.min(box[3],next.box[3])>Math.max(box[1],next.box[1]);
        if(cols)add('Spaltenfolge',next,raw=>{
          const a=[...ps];[a[i],a[i+1]]=[a[i+1],a[i]];setKids(raw,p,a);
        },{box:next.box,variant:n.role+'/'+next.role,choice:{refs:ps.filter(ref)}});
        const [hNode,fig]=h&&next.role==='/Figure'?[n,next]:n.role==='/Figure'&&heading(next)?[next,n]:[];
        if(hNode&&kids(d,hNode)&&!intersect(box,next.box))add('BildImTitel',fig,
          raw=>move(d,raw,fig,p,hNode,n===fig?0:kids(d,hNode).length),{variant:n===fig?'vor':'nach'});
      }
      if(n.role==='/LI'&&n.children.length===2&&n.children[0].role==='/Lbl'&&n.children[1].role==='/LBody'){
        const [label,body]=n.children, lk=kids(d,label), bk=kids(d,body);
        if(lk?.length===1&&bk?.length&&label.marks.length===1&&body.marks.length&&label.page===body.page){
          const lm=label.marks[0], bm=body.marks[0], page=lm.page;
          if(lm.scope===bm.scope&&lm.scope===c.pages[page-1].ref&&lm.mcid!==null&&bm.mcid!==null&&lm.stream===bm.stream){
            try{
              const slot=parentEntry(d,lm.scope);
              add('ZeichenImListentext',body,raw=>{
                setKids(raw,n,ks.filter(k=>k!==label.ref));setKids(raw,body,[...lk,...bk]);
                writeBacklinks(d,raw,slot,a=>{a[lm.mcid]=body.ref;});
              },{box:hull(label.box,body.box),variant:bm.events.length>1?'mehrzeilig':'einzeilig'});
              const l=knownMark(d,lm), b=knownMark(d,bm);
              if(n.rawRole==='/LI'&&label.rawRole==='/Lbl'&&body.rawRole==='/LBody'&&bk.length===1&&l&&b&&
                 l.mark.endIndex+1===b.at&&Object.keys(lm.props).length===1&&
                 Object.keys(bm.props).length===1&&l.mark.text===b.mark.text){
                const pageRef=c.pages[page-1].ref, child=c.get(bk[0]);
                let inherited=n;
                while(inherited&&inherited.dict['/Pg']===undefined)inherited=inherited.parent;
                const explicit=child?.['/Pg']??inherited?.dict['/Pg'];
                const merged=explicit===pageRef?bk:[{'/Type':'/MCR','/Pg':pageRef,'/MCID':bm.mcid}];
                add('ListeAlsAbsatz',n,raw=>{
                  changeStream(raw,lm.stream,[[l.mark.o.start,l.mark.o.end,b.mark.o.bytes],
                    [l.mark.end.start,l.mark.end.end,''],[b.mark.o.start,b.mark.o.end,'']]);
                  set(raw,n.ref,'/S','/P');setKids(raw,n,merged);
                  writeBacklinks(d,raw,slot,a=>{a[lm.mcid]=null;a[bm.mcid]=n.ref;});
                },{variant:explicit===pageRef?'':'mit-seitenbezug'});
              }
            }catch{/* Kein sicher veränderbarer Elterneintrag. */}
          }
        }
      }
    }
    if(n.role==='/Note'&&n.dict['/ID']&&rect(box)){
      const other=nodes.filter(k=>k!==n&&k.dict['/ID']&&pdfString(c.get(k.dict['/ID']))!==pdfString(c.get(n.dict['/ID'])));
      for(const k of [other.find(k=>k.role==='/Note'),other.find(k=>k.role!=='/Note')].filter(Boolean))
        add('DoppelteKennung',n,raw=>set(raw,n.ref,'/ID',c.get(k.dict['/ID'])),
          {variant:k.role,choice:{text:pdfString(c.get(n.dict['/ID']))}});
    }
    if(n.role==='/P'&&ks?.length===1&&i>=0&&n.marks.length===1&&n.marks[0].mcid!==null&&rect(box)&&
       n.marks[0].events.some(e=>e.kind==='text')&&n.marks[0].scope===c.pages[n.page-1]?.ref){
      const m=n.marks[0], t=knownMark(d,m);
      if(t&&Object.keys(m.props).length===1)try{
        const slot=parentEntry(d,m.scope);
        add('Ungemarkiert',n,raw=>{
          changeStream(raw,m.stream,around(t.mark));
          writeBacklinks(d,raw,slot,a=>{a[m.mcid]=null;});
          setKids(raw,p,ps.filter(k=>k!==n.ref));
        },{object:m.stream,variant:m.events.length===1?'einzeln':'mehrteilig',choice:{parent:p.ref,index:i,roleName:n.rawRole}});
        const art=c.pages[n.page-1].marks.filter(a=>a.stream===m.stream&&a.artifact&&a.events.some(e=>e.kind==='path'))
          .find(a=>a.ordinal===m.ordinal+1||a.ordinal===m.ordinal-1);
        const b=art&&knownMark(d,art);
        if(b&&rect(art.box)&&b.mark.text===t.mark.text&&
           (t.mark.endIndex+1===b.at||b.mark.endIndex+1===t.at)){
          const after=t.at<b.at;
          add('SchmuckImAbsatz',n,raw=>changeStream(raw,m.stream,after?
            [[t.mark.end.start,t.mark.end.end,''],[b.mark.end.end,b.mark.end.end,' EMC']]:
            [[t.mark.o.start,t.mark.o.end,''],[b.mark.o.start,b.mark.o.start,t.mark.o.bytes+' ']]),
          {object:m.stream,box:art.box,variant:after?'nach':'vor'});
        }
      }catch{/* Kein sicher veränderbarer Elterneintrag. */}
    }
  }
  if(dict(mapped))for(const [role,target] of Object.entries(mapped)){
    const used=nodes.filter(n=>n.rawRole===role&&n.role===target&&rect(n.box));
    if(used.length&&role!==target&&!Object.hasOwn(mapped,target)&&!Object.hasOwn(mapped,'/Span')&&target!=='/Span'){
      const n=used[0], direct=c.root['/RoleMap'], object=ref(direct)?direct:root;
      add('Rolle',n,raw=>{
        if(ref(direct))set(raw,direct,role,'/Span');
        else set(raw,root,'/RoleMap',{...mapped,[role]:'/Span'});
      },{object,variant:target,choice:{role:target},box:null});
      out.at(-1).anchor=role;
    }
  }
  for(const p of c.pages)if(p.annotations.length&&c.get(p.ref)['/Tabs']==='/S')
    add('Tastaturfolge',null,raw=>drop(raw,p.ref,'/Tabs'),{page:p.n,object:p.ref});
  for(const entry of c.objects){
    const {dict:o,node:n,page,object}=entry, p=c.pages[page-1], box=c.get(o['/Rect']);
    if(!rect(box)||!n.ref||!p||n.page!==page)continue;
    const isLink=o['/Subtype']==='/Link'&&n.role==='/Link';
    const isField=o['/Subtype']==='/Widget'&&n.role==='/Form';
    if(isLink&&pdfString(c.get(o['/Contents'])))add('Linkbeschreibung',n,raw=>drop(raw,object,'/Contents'),
      {object,box,choice:{text:pdfString(c.get(o['/Contents']))}});
    const k=kids(d,n), ps=kids(d,n.parent), at=ps?.indexOf(n.ref)??-1;
    if(!(isLink||isField)||!k||at<0||n.children.length||n.objects.length!==1||n.rawRole!==n.role)continue;
    const par=n.parent, key=c.get(o['/StructParent']), tree=c.root['/ParentTree'];
    if(c.parentTree.get(key)!==n.ref)continue;
    const itemIndex=n.items.indexOf(entry);
    if(itemIndex<0)continue;
    if(isField&&k.length===1){
      add('Feld',n,raw=>set(raw,n.ref,'/S','/P'),{object,box,variant:'einzeln'});
    }
    const removeNumber=removableNumber(d,key);
    if(removeNumber&&Object.keys(n.dict).every(k=>['/Type','/S','/P','/Pg','/K'].includes(k))){
      const detach=raw=>{drop(raw,object,'/StructParent');removeNumber(raw);};
      if(isField&&k.length===1&&par.items[at-1]?.role==='/P')
        add('Feld',n,raw=>{detach(raw);setKids(raw,par,ps.filter(x=>x!==n.ref));},
          {object,box,variant:'ohne-objektverweis'});
      if(isLink&&par.role==='/P'&&n.marks.length&&n.marks.every(m=>m.scope===p.ref&&m.mcid!==null)&&
           n.items.length===n.marks.length+1&&n.marks.every(m=>!m.children.length)){
        try {
          const slot=parentEntry(d,p.ref), flat=k.filter((_,i)=>i!==itemIndex);
          add('Link',n,raw=>{
            detach(raw);setKids(raw,par,[...ps.slice(0,at),...flat,...ps.slice(at+1)]);
            writeBacklinks(d,raw,slot,a=>{for(const m of n.marks)a[m.mcid]=par.ref;});
          },{object,box,variant:'ohne-objektverweis/'+n.marks.length});
          if(n.marks.length===1){
            const m=n.marks[0], info=knownMark(d,m);
            for(const step of [-1,1]){
              const neighbour=par.items[at+step], near=neighbour?.events&&knownMark(d,neighbour);
              if(!info||!near||m.stream!==neighbour.stream||m.scope!==neighbour.scope||neighbour.mcid===null||
                 Object.keys(m.props).length!==1||Object.keys(neighbour.props).length!==1)continue;
              const [first,second]=step<0?[near,info]:[info,near];
              if(first.mark.endIndex+1!==second.at||first.mark.text!==second.mark.text)continue;
              const keep=step<0?neighbour.mcid:m.mcid, gone=step<0?m.mcid:neighbour.mcid;
              add('Link',n,raw=>{
                detach(raw);
                changeStream(raw,m.stream,[[first.mark.end.start,first.mark.end.end,''],
                  [second.mark.o.start,second.mark.o.end,'']]);
                const index=Math.min(at,at+step);
                setKids(raw,par,[...ps.slice(0,index),keep,...ps.slice(index+2)]);
                writeBacklinks(d,raw,slot,a=>{a[keep]=par.ref;a[gone]=null;});
              },{object,box,variant:'geteilte-markierung/'+(step<0?'vor':'nach')});
            }
          }
        }catch{/* Kein einzelner separater Rückverweis. */}
      }
    }
    if(ref(tree)&&par.role==='/P'&&n.marks.every(m=>m.scope===p.ref&&m.mcid!==null)&&
       n.items.length===n.marks.length+1&&(!isLink||n.marks.length)){
      try{
        const slot=n.marks.length?parentEntry(d,p.ref):null;
        add(isLink?'Link':'Feld',n,raw=>{
          setKids(raw,par,[...ps.slice(0,at),...k.filter((_,i)=>!isLink||i!==itemIndex),...ps.slice(at+1)]);
          if(slot)writeBacklinks(d,raw,slot,a=>{for(const m of n.marks)a[m.mcid]=par.ref;});
          changeNumberTree(d,raw,tree,key,par.ref);
        },{object,box,variant:(at===0?'Anfang':at===ps.length-1?'Ende':'Mitte')+'/'+n.marks.length});
      }catch{/* Die Rückverweise sind nicht getrennt veränderbar. */}
    }else if(isLink&&k.length>=2)add('Link',n,raw=>set(raw,n.ref,'/S','/P'),{object,box,variant:'Absatz/'+n.marks.length});
  }
  const lang=pdfString(c.get(c.catalog['/Lang']));
  if(lang)add('Dokumentsprache',null,raw=>drop(raw,catalog,'/Lang'),{object:catalog,choice:{text:lang}});
  const title=titleSlot(d);
  if(title)for(const [name,variant] of [['dokument.pdf','mit Endung'],['entwurf_dokument_v2','Versionsname']])add('Dateititel',null,raw=>{
    xmpChange(raw,title.id,title.source.slice(0,title.start)+name+title.source.slice(title.end));
    if(title.info)set(raw,title.info,'/Title','u:'+name);
  },{object:title.id,variant,choice:{text:title.title}});
  const meta=c.catalog['/Metadata'], stream=d.raw['obj:'+meta]?.stream;
  if(stream?.data&&!stream.dict['/Filter']){
    const xml=Buffer.from(stream.data,'base64').toString('utf8');
    const matches=[...xml.matchAll(/<pdfuaid:part(?:\s[^>]*)?>\s*1\s*<\/pdfuaid:part>/gu)];
    if(matches.length===1)add('Herausgeber',null,raw=>xmpChange(raw,meta,xml.replace(matches[0][0],'')),{object:meta});
  }
  return out;
}

// Scour the whole document, then diversify first by layout, then by page and position.
export function sample(d,cap=3){
  const all=candidates(d), chosen=[];
  for(const kind of Object.keys(kinds)){
    const options=all.filter(x=>x.kind===kind);
    const take=[];
    while(options.length&&take.length<cap){
      const score=x=> {
        const y=x.box?(x.box[1]+x.box[3])/2:0;
        return (take.some(k=>k.variant===x.variant)?0:100)+
          (take.some(k=>k.page===x.page)?0:10)+
          (take.length?Math.min(...take.map(k=>Math.abs((k.page??0)-(x.page??0))+
            Math.abs((k.box?(k.box[1]+k.box[3])/2:0)-y))):0);
      };
      options.sort((a,b)=>score(b)-score(a));
      take.push(options.shift());
    }
    chosen.push(...take);
  }
  return {chosen,available:Object.fromEntries(Object.keys(kinds).map(k=>[k,all.filter(x=>x.kind===k).length]))};
}

export function plant(d,candidate){
  const raw=structuredClone(d.raw);
  candidate.apply(raw);
  if(equal(raw,d.raw))fail('Die Pflanzung hat nichts verändert.');
  return raw;
}
