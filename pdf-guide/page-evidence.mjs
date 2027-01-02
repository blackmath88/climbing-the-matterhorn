import {pdfString,unicode} from './upstream/syntax.mjs';

const arr=x=>x==null?[]:Array.isArray(x)?x:[x];
const name=(x)=>typeof x==='string'?x.replace(/^\//,'').replace(/[\x00-\x1f\x7f\u2028-\u202e\u2066-\u2069]/g,
  c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')):'unbekannt';
const cut=(x,n=220)=>typeof x==='string'&&x.length>n?x.slice(0,n)+'…':x;
const ref=x=>typeof x==='string'&&/^\d+ \d+ R$/.test(x);
const intersects=(a,b)=>a&&b&&a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
const within=(a,b)=>intersects(a,b)&&a[0]>=b[0]-.008&&a[1]>=b[1]-.008&&a[2]<=b[2]+.008&&a[3]<=b[3]+.008;
const triggerNames={O:'Seite öffnen',C:'Seite schliessen',Fo:'Fokus erhalten',Bl:'Fokus verlieren',
  E:'Zeiger hinein',X:'Zeiger hinaus',D:'Taste drücken',U:'Taste loslassen',K:'Tastenanschlag',
  F:'Formatierung',V:'Eingabe prüfen',PV:'Seite sichtbar',PI:'Seite unsichtbar',PO:'Anmerkungsseite öffnen',PC:'Anmerkungsseite schliessen'};

// Inspect bytes only: no media player and no image decompression. Each reported colour
// is the first pixel's palette entry, not a measurement of the displayed frame.
export function gifInfo(b) {
  if(b.length<13||!/^GIF8[79]a$/.test(b.toString('ascii',0,6))) return null;
  const width=b.readUInt16LE(6),height=b.readUInt16LE(8), flags=b[10];
  const length=f=>f&128?3*(2**((f&7)+1)):0;
  const global=b.subarray(13,13+length(flags));
  let i=13+length(flags), delay=null, transparent=false, loop=null, complete=false, count=0;
  const frames=[];
  function blocks() {
    while(i<b.length) {const n=b[i++];if(!n) return true;i+=n;}
    return false;
  }
  while(i<b.length&&count<10000) {
    const tag=b[i++];
    if(tag===0x3b) {complete=true;break;}
    if(tag===0x21) {
      const ext=b[i++];
      if(ext===0xf9&&i+5<b.length&&b[i]===4) {
        delay=b.readUInt16LE(i+2)*10;transparent=Boolean(b[i+1]&1);
      }
      if(ext===0xff&&b.toString('ascii',i+1,i+12)==='NETSCAPE2.0'&&i+16<b.length&&b[i+12]===3&&b[i+13]===1)
        loop=b.readUInt16LE(i+14);
      if(!blocks()) break;
    } else if(tag===0x2c&&i+9<=b.length) {
      const f=b[i+8];i+=9;
      const n=length(f), palette=n?b.subarray(i,i+n):global;i+=n;
      const bits=b[i++], size=b[i];
      let first=null;
      if(Number.isInteger(bits)&&bits>=2&&bits<=8&&size>=2&&i+2<b.length&&!transparent) {
        const code=b.readUInt16LE(i+1), mask=(1<<(bits+1))-1;
        const index=(code&mask)===(1<<bits)?(code>>(bits+1))&mask:code&mask;
        if(index<(1<<bits)&&index*3+3<=palette.length) first='#'+palette.subarray(index*3,index*3+3).toString('hex');
      }
      if(!blocks()) break;
      count++;if(frames.length<12) frames.push({delay,first});
      delay=null;transparent=false;
    } else break;
  }
  return {width,height,count,frames,loop,complete};
}

export function inspectEvidence(core,document,pageBox,inventory) {
  const {get,raw,stream,catalog}=core;
  const text=x=>pdfString(get(x));
  const byPage=new Map(core.pages.map(p=>[p.ref,p.n]));
  const placed=new Map(), locations=new Map(), generic=[];
  const featureUncertain=new Set();
  const objectsByPage=new Map();
  for(const o of core.objects) {
    if(!objectsByPage.has(o.page)) objectsByPage.set(o.page,new Map());
    objectsByPage.get(o.page).set(o.object,o);
  }
  for(const p of core.pages) for(const x of p.annotations) {
    if(!locations.has(x)) locations.set(x,new Set());
    locations.get(x).add(p.n);
  }
  function actions(x,visit,seen=new Set(),depth=0) {
    if(x==null) return;
    if(depth>32||seen.size>512) {featureUncertain.add('actions');return;}
    const d=get(x);
    if(!d||typeof d!=='object') {
      if(ref(x)&&!d) featureUncertain.add('actions');
      return;
    }
    if(seen.has(d)) return;
    seen.add(d);
    if(Array.isArray(d)) {for(const k of d) actions(k,visit,seen,depth+1);return;}
    visit(d,x);
    actions(d['/Next'],visit,seen,depth+1);
  }
  function place(x,p,trigger,object=null,box=null) {
    actions(x,(d,id)=>{
      if(d['/S']!=='/JavaScript'&&!Object.hasOwn(d,'/JS')) return;
      if(!placed.has(d)) placed.set(d,[]);
      const matches=placed.get(d);
      if(matches.some(s=>s.page===p&&s.trigger===trigger&&s.object===object)) return;
      let code=text(d['/JS'])||null;
      if(code==null&&ref(d['/JS'])) try {code=unicode(Buffer.from(stream(d['/JS']),'latin1'));} catch { /* unreachable */ }
      matches.push({page:p,trigger,object:ref(id)?id:object,box,code:cut(code,500)});
    });
  }
  function at(d,p,where,id,box,defaultTrigger) {
    if(!d) return;
    place(d['/A'],p,defaultTrigger,id,box);
    const aa=get(d['/AA']);
    if(d['/AA']!=null&&!aa) featureUncertain.add('actions');
    for(const [k,v] of Object.entries(aa??{}))
      place(v,p,triggerNames[name(k)]??where+' '+name(k),id,box);
  }
  place(catalog['/OpenAction'],1,'Dokument öffnen');
  at(catalog,1,'Dokument',null,null,'Dokumentaktion');
  function names(x,seen=new Set(),depth=0) {
    if(x==null) return;
    if(depth>48||seen.size>=10000) {featureUncertain.add('actions');return;}
    const d=get(x);if(!d) {featureUncertain.add('actions');return;}
    if(seen.has(d)) return;
    seen.add(d);
    const list=arr(get(d['/Names']));
    for(let i=1;i<list.length;i+=2) place(list[i],1,'Dokument öffnen (JavaScript-Namensbaum)');
    for(const k of arr(get(d['/Kids']))) names(k,seen,depth+1);
  }
  names(get(catalog['/Names'])?.['/JavaScript']);
  function onField(x,seen=new Set(),depth=0) {
    if(x==null) return [];
    if(depth>48||seen.size>=10000) {featureUncertain.add('actions');return [];}
    const d=get(x);if(!d||seen.has(d)) return [];
    seen.add(d);
    const pages=new Set(locations.get(x));
    if(byPage.has(d['/P'])) pages.add(byPage.get(d['/P']));
    for(const k of arr(get(d['/Kids']))) for(const p of onField(k,seen,depth+1)) pages.add(p);
    if(!locations.has(x)) for(const p of pages.size?pages:[1]) at(d,p,'Feld',ref(x)?x:null,null,'Feldaktion');
    return pages;
  }
  const fields=new Set();
  for(const f of arr(get(get(catalog['/AcroForm'])?.['/Fields']))) onField(f,fields);

  const collect=new Map();
  for(const p of core.pages) {
    at(get(p.ref),p.n,'Seite',p.ref,null,'Seitenaktion');
    const list=[],known=objectsByPage.get(p.n);
    const candidates=[...new Set([...p.annotations,...(known?.keys()??[])])];
    for(const x of candidates) {
      const d=get(x),box=pageBox(p,get(d?.['/Rect']));
      if(!p.annotations.includes(x)&&d?.['/Type']!=='/Annot'&&!d?.['/Subtype']) continue;
      if(!d) featureUncertain.add('annotations');
      at(d,p.n,'Anmerkung',ref(x)?x:null,box,'Anmerkung aktivieren');
      const owned=known?.get(x)?.node;
      list.push({x,d,box,owned});
    }
    collect.set(p.n,list);
  }
  // An inventoried script without a proven trigger is never silently discarded.
  for(const s of inventory) if(!placed.has(s.dict))
    generic.push({page:1,trigger:'Auslöser nicht zugeordnet (Dokumentbestand)',object:s.origin,box:null,code:cut(s.code,500)});
  const byScriptPage=new Map();
  for(const s of [...placed.values()].flat().concat(generic)) {
    if(!byScriptPage.has(s.page)) byScriptPage.set(s.page,[]);
    byScriptPage.get(s.page).push(s);
  }

  function streamBytes(x,decode=false) {
    const s=ref(x)?raw['obj:'+x]?.stream:null;
    if(!s||typeof s.data!=='string') return {size:null,bytes:null,encoded:false};
    const size=s.data.length/4*3-(s.data.endsWith('==')?2:s.data.endsWith('=')?1:0);
    return {size,encoded:!!s.dict?.['/Filter'],bytes:decode&&size<=2**20&&!s.dict?.['/Filter']?Buffer.from(s.data,'base64'):null};
  }
  const filespec=x=>{
    const d=get(x), ef=get(d?.['/EF']);
    return {embedded:ef?.['/UF']??ef?.['/F'],label:text(d?.['/UF'])||text(d?.['/F'])||text(x)||null};
  };
  function mediaOf({x,d,box,owned},renditions=[]) {
    const subtype=get(d?.['/Subtype']);
    if(!['/Sound','/Screen','/Movie','/RichMedia','/3D'].includes(subtype)&&!renditions.length) return [];
    const alt=text(owned?.dict?.['/Alt'])||null, label=text(d?.['/Contents'])||null;
    const assets=[];
    const add=(embedded,label,mime,alt,raster=null)=>{
      const s=streamBytes(embedded,true);
      const info=s.bytes?gifInfo(s.bytes):null;
      // An SVG can blink by itself. Quote its animation rules; nothing is played.
      const svg=s.bytes&&/svg/i.test(mime??label??'')?s.bytes.toString('utf8'):'';
      const motion=[...svg.matchAll(/<(?:animate|animateTransform|animateMotion|set)\b[^>]*>|@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*|animation(?:-[a-z]+)?\s*:[^;}"]+/gi)].slice(0,6).map(m=>cut(m[0].replace(/\s+/g,' '),220));
      assets.push({label:cut(label,100),mime:cut(mime,80),alt:cut(alt,220),size:s.size,encoded:s.encoded,info,raster,...(motion.length?{motion}:{})});
    };
    for(const x of renditions) {
      const pending=[x], seen=new Set();
      while(pending.length&&seen.size<64) {
        const d=get(pending.pop());
        if(!d||seen.has(d)) continue;
        seen.add(d);
        for(const c of arr(get(d['/R']))) pending.push(c);
        const c=get(d['/C']);
        if(!c) continue;
        if(c['/S']==='/MCS') {pending.push({'/C':c['/D']});continue;}
        const f=filespec(c['/D']), alt=arr(get(c['/Alt'])).filter((_,i)=>i%2===1).map(text).filter(Boolean).join(' | ');
        add(f.embedded,f.label,text(c['/CT'])||null,alt||null);
      }
    }
    if(subtype==='/Sound') add(d['/Sound'],null,'PDF Sound',null);
    if(subtype==='/Movie') {
      const m=get(d['/Movie']), f=filespec(m?.['/F']);
      add(f.embedded,f.label,'Film',null,get(m?.['/Aspect'])??null);
    }
    if(subtype==='/3D') add(d['/3DD'],null,'3D',null);
    if(subtype==='/RichMedia') {
      const visit=(x,seen=new Set(),depth=0)=>{
        if(depth>24||seen.size>=128) return;
        const n=get(x);if(!n||seen.has(n)) return;
        seen.add(n);
        for(const [i,asset] of arr(get(n['/Names'])).entries()) if(i%2&&assets.length<24) {
          const f=filespec(asset);add(f.embedded,f.label,null,null);
        }
        for(const k of arr(get(n['/Kids']))) visit(k,seen,depth+1);
      };
      visit(get(d['/RichMediaContent'])?.['/Assets']);
    }
    const rect=get(d?.['/Rect']);
    const size=Array.isArray(rect)&&rect.length===4&&rect.every(Number.isFinite)
      ? [Math.abs(rect[2]-rect[0]),Math.abs(rect[3]-rect[1])].map(Math.round):null;
    return [{object:ref(x)?x:null,box,subtype:name(subtype),alt:cut(alt),label:cut(label),assets,size}];
  }
  const renditionByTarget=new Map();
  // Renditions may be triggered by an object other than their display annotation.
  const rendition=(v,own=null)=>actions(v,d=>{
    if(d['/S']!=='/Rendition'||d['/R']==null) return;
    const target=d['/AN']??own;if(!target) {featureUncertain.add('annotations');return;}
    if(!renditionByTarget.has(target)) renditionByTarget.set(target,new Set());
    renditionByTarget.get(target).add(d['/R']);
  });
  rendition(catalog['/OpenAction']);
  for(const p of core.pages) for(const {x,d} of collect.get(p.n)) {
    rendition(d?.['/A'],x);
    for(const a of Object.values(get(d?.['/AA'])??{})) rendition(a,x);
  }
  const indexedHeaders=new Map();
  const cellsByPage=new Map(),tableAncestors=new Map();
  const tableOf=n=>{
    if(tableAncestors.has(n)) return tableAncestors.get(n);
    const t=n?.role==='/Table'?n:n?.parent?tableOf(n.parent):null;
    tableAncestors.set(n,t);return t;
  };
  for(const n of core.nodes) {
    if(['/TD','/TH'].includes(n.role)) {
      if(!cellsByPage.has(n.page)) cellsByPage.set(n.page,[]);
      cellsByPage.get(n.page).push(n);
    }
    const id=text(n.dict['/ID']);
    if(n.role==='/TH'&&id) {
      if(!indexedHeaders.has(id)) indexedHeaders.set(id,[]);
      indexedHeaders.get(id).push(n);
    }
  }
  const transcript=/\b(?:transkript|transcript|transcription|trascrizione|abschrift)\b/i;
  const namedAlternatives=[];
  for(const p of core.pages) for(const e of [...p.unmarked,...p.marks.flatMap(m=>m.events)]) {
    if(e.kind==='text'&&transcript.test(e.text??'')&&namedAlternatives.length<24)
      namedAlternatives.push({page:p.n,text:cut(e.text)});
  }
  const textOf=(n,limit=220)=>{
    const parts=[];
    function walk(n) {
      if(parts.join(' ').length>=limit) return;
      if(n.events) {
        for(const e of n.events) if(e.kind==='text'&&e.text) {
          parts.push(e.text);if(parts.join(' ').length>=limit) break;
        }
      } else for(const child of n.items??[]) walk(child);
    }
    walk(n);return cut(parts.join(' '),limit);
  };
  const uncertainTree=core.issues.some(x=>/structur|marked content|marked-content|object reference|ParentTree|XObject|inline image/i.test(x));
  const uncertainGraphics=core.issues.some(x=>/inline image|XObject|font state/i.test(x));
  const brokenThreads=core.get(catalog['/Threads'])===undefined&&Object.hasOwn(catalog,'/Threads')||
    document.issues.some(s=>s.includes('Artikelkette'))||document.threads.some(t=>!t.beads.length||t.beads.some(b=>b.page==null));
  const knownMarkup=new Map();
  function pageRoles(nodes,roles) {
    for(const x of nodes) {
      if(x.kind==='tag') {roles.add(x.role);roles.add(x.originalRole);}
      if(x.items) pageRoles(x.items,roles);
    }
  }
  for(const p of document.pages) {
    const roles=new Set(); pageRoles(p.tree,roles); knownMarkup.set(p.number,roles);
  }
  const textPages=new Map(), articleSnippets=new WeakMap();
  for(const p of core.pages) textPages.set(p.n,p.marks.flatMap(m=>m.events).concat(p.unmarked)
    .filter(e=>e.kind==='text'&&e.text).sort((a,b)=>a.order-b.order));
  function snippet(b) {
    if(!articleSnippets.has(b)) {
      const text=[];
      if(Array.isArray(b.rectangle)&&b.rectangle.length===4) for(const e of textPages.get(b.page)??[]) {
        if(e.x>=b.rectangle[0]&&e.x<=b.rectangle[2]&&e.y>=b.rectangle[1]&&e.y<=b.rectangle[3]) text.push(e.text);
        if(text.length===3) break;
      }
      articleSnippets.set(b,cut(text.join(' | '),120));
    }
    return articleSnippets.get(b);
  }
  for(const p of core.pages) {
    const marks=p.marks.flatMap(m=>m.events.map(e=>({e,m})));
    const all=marks.concat(p.unmarked.map(e=>({e,m:null}))).sort((a,b)=>a.e.order-b.e.order);
    const graphics=all.filter(({e})=>['image','path','shading'].includes(e.kind)).map(({e,m})=>({
      kind:e.kind,raw:m?.node,artifact:!!m?.artifact,box:pageBox(p,e.box),order:e.order,
    }));
    const items=collect.get(p.n), scripts=byScriptPage.get(p.n)??[];
    const media=items.flatMap(item=>mediaOf(item,[...(renditionByTarget.get(item.x)??[])]));
    const images=graphics.filter(g=>g.kind==='image');
    const invisibles=p.invisible.map(({item,target})=>{
      const box=pageBox(p,item.box);
      const near=images.find(g=>intersects(g.box,box)||(box===null&&g.box));
      return {box,object:target?.object??null,text:cut(item.text,350),
        status:target?.artifact?'Dekoration':target?.node?'Tag '+name(target.node.role):'ohne Tag',
        image:near?.box??null,unreadable:item.unreadable,unknownCount:item.unknownCount};
    });
    const threads=document.threads.filter(t=>t.beads.some(b=>b.page===p.n)||p.n===1&&!t.beads.some(b=>b.page)).map(t=>({
      object:t.id,title:cut(t.info['/Title'],100),count:t.beads.length,
      beads:t.beads.map((b,i)=>({i:i+1,page:b.page,object:b.id,
        box:b.page?pageBox(core.pages[b.page-1],b.rectangle):null,
        text:snippet(b)})),
    }));
    const annotations=[], linkBackgrounds=[], table=[];
    const mediaObjects=new Set(media.map(m=>m.object).filter(Boolean));
    let hasImageMap=false;
    for(const {x,d,box,owned} of items) {
      if(!d) continue;
      const subtype=name(get(d['/Subtype'])), id=ref(x)?x:null;
      const appearances=get(d['/AP']);
      const appearance=get(appearances?.['/N']);
      const appearanceRefs=appearance?.['/BBox']?[appearances['/N']]:Object.values(appearance??{}).filter(ref);
      let draws=false, artifact=false;
      for(const r of appearanceRefs.slice(0,8)) try {
        const s=stream(r).slice(0,12000);
        draws ||= /(?:^|\s)(?:S|s|f\*?|B\*?|b\*?|Do|sh)(?=\s|$)/.test(s);
        artifact ||= /\/Artifact\b/.test(s);
      } catch { /* appearance not readable */ }
      if(subtype!=='Link'&&subtype!=='Widget' || appearances&&draws) annotations.push({
        object:id,box,subtype,role:owned?name(owned.role):null,describedWithMedia:mediaObjects.has(id),
        label:cut(text(d['/Contents'])),alt:cut(text(owned?.dict?.['/Alt'])),
        appearance:appearances?artifact?'Artefakt-Markierung im Aussehen':draws?'Zeichnung vorhanden':'vorhanden (Inhalt nicht bestimmt)':'kein eigener Aussehensstrom',
      });
      let isMap=false, action=null;
      actions(d['/A'],a=>{isMap||=get(a['/IsMap'])===true;action??=get(a['/S']);});
      for(const a of Object.values(get(d['/AA'])??{})) actions(a,d=>{isMap||=get(d['/IsMap'])===true;});
      // A button can carry the same kind of image map as a link.
      if(subtype!=='Link'&&!isMap) continue;
      hasImageMap||=isMap;
      const under=graphics.filter(g=>within(g.box,box)||intersects(g.box,box)&&g.kind==='image');
      const types=Object.create(null), figures=new Set();
      for(const g of under) {
        const label=g.kind==='image'?'Bild':g.kind==='shading'?'Verlauf':'Zeichnung';
        const k=label+(g.artifact?' (als Dekoration markiert)':'');
        types[k]=(types[k]??0)+1;
        let n=g.raw; while(n&&n.role!=='/Figure') n=n.parent;
        const alt=text(n?.dict?.['/Alt']);if(alt) figures.add(cut(alt,120));
      }
      linkBackgrounds.push({object:id,box,isMap,...(subtype==='Link'?{}:{subtype}),action:action?name(action):d['/Dest']?'Ziel auf Seite':null,
        label:cut(owned?textOf(owned):all.filter(({e})=>e.kind==='text'&&intersects(pageBox(p,e.box),box))
          .slice(0,4).map(({e})=>e.text).join(' | ')),
        contents:cut(text(d['/Contents'])),alt:cut(text(owned?.dict?.['/Alt'])),
        figures:[...figures].slice(0,5),graphics:types,appearance:!!appearances});
    }
    for(const n of cellsByPage.get(p.n)??[]) {
      const attrs=core.attributes(n).filter(a=>get(a['/O'])==='/Table');
      const headerIds=attrs.flatMap(a=>arr(get(a['/Headers'])).map(text));
      const id=text(n.dict['/ID']), scopes=attrs.map(a=>a['/Scope']).filter(Boolean);
      const spans=attrs.flatMap(a=>['/RowSpan','/ColSpan'].flatMap(k=>Number.isSafeInteger(get(a[k]))&&get(a[k])>1
        ? [{key:name(k),value:get(a[k])}] : []));
      if(!id&&!scopes.length&&!headerIds.length&&!spans.length&&n.role!=='/TD') continue;
      const headers=headerIds.map(id=>{
        const nodes=indexedHeaders.get(id)??[];
        const local=nodes.filter(h=>tableOf(h)===tableOf(n));
        return {id:cut(id,90),count:nodes.length,local:local.length,text:local.length===1?textOf(local[0],100):null};
      });
      table.push({object:n.object,box:pageBox(p,n.box),role:name(n.role),id:cut(id,90),text:textOf(n,100),scopes,headers,spans});
    }
    const missing=[...all.map(x=>x.e),...p.invisible.map(x=>x.item),...p.appearances.flatMap(a=>a.events)]
      .filter(e=>e.unreadable||e.unknownCount);
    document.pages[p.n-1].evidence={scripts,media,
      alternatives:media.length?namedAlternatives.slice().sort((a,b)=>Math.abs(a.page-p.n)-Math.abs(b.page-p.n)).slice(0,4):[],
      ocr:invisibles,scanImages:images.map(g=>g.box).filter(Boolean),
      threads,annotations,linkBackgrounds,table,
      unreadable:missing.reduce((n,e)=>n+e.unreadable,0),unknownRuns:missing.filter(e=>e.unknownCount).length};
    const uncertainAnnots=featureUncertain.has('annotations')||uncertainTree||
      (get(p.ref)?.['/Annots']!=null&&!Array.isArray(get(get(p.ref)?.['/Annots'])));
    const uncertainActions=uncertainAnnots||featureUncertain.has('actions');
    const roles=knownMarkup.get(p.n);
    document.pages[p.n-1].features={
      scriptAbsent:!uncertainActions&&!scripts.length,
      mediaAbsent:!uncertainActions&&!media.length,
      mediaAnnotAbsent:!uncertainActions&&!media.some(m=>m.subtype!=='Sound'),
      soundAbsent:!uncertainAnnots&&!media.some(m=>m.subtype==='Sound'),
      textAbsent:!uncertainGraphics&&!p.invisible.length&&!all.some(({e})=>e.kind==='text'),
      linkAbsent:!uncertainAnnots&&!linkBackgrounds.some(l=>!l.subtype)&&!roles.has('/Link'),
      annotationsAbsent:!uncertainAnnots&&!items.length,
      imageMapAbsent:!uncertainActions&&!hasImageMap,
      threadAbsent:!brokenThreads&&!threads.length,
      listAbsent:!uncertainTree&&!roles.has('/L'),
      tableTagAbsent:!uncertainTree&&!roles.has('/Table'),
      artifactAbsent:!uncertainGraphics&&!p.marks.some(m=>m.artifact),
      roleMapAbsent:!uncertainTree&&(!core.root||!Object.hasOwn(core.root,'/RoleMap')||Object.keys(get(core.root['/RoleMap'])??{'?':true}).length===0),
    };
  }
}
