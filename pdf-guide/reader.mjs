import {execFileSync} from 'node:child_process';
import {resolve, join} from 'node:path';
import {mkdirSync, readdirSync, readFileSync} from 'node:fs';
import {readPDF, pdfString} from './upstream/reader.mjs';
import {unicode} from './upstream/syntax.mjs';
import {localToolEnv} from './providers.mjs';
import {inspectEvidence} from './page-evidence.mjs';

const arr = x => x == null ? [] : Array.isArray(x) ? x : [x];
const isRef = x => typeof x === 'string' && /^\d+ \d+ R$/.test(x);
const pixels = ([a,b,c,d], [x0,y0,x1,y1], rotate) => {
  const point = (x,y) => {
    const u = (x-x0)/(x1-x0), v = (y1-y)/(y1-y0);
    return ({90:[1-v,u],180:[1-u,1-v],270:[v,1-u]})[rotate] ?? [u,v];
  };
  const [x,y]=point(a,b), [u,v]=point(c,d);
  const clamp = n => +Math.max(0,Math.min(1,n)).toFixed(5);
  const box=[clamp(Math.min(x,u)),clamp(Math.min(y,v)),clamp(Math.max(x,u)),clamp(Math.max(y,v))];
  return box[2]>box[0]&&box[3]>box[1]?box:null;
};
export const pageBox = (page, box) => Array.isArray(box)&&box.length===4&&box.every(Number.isFinite)
  ? pixels(box,page.box,((page.rotate%360)+360)%360) : null;

const labels = new Map([
  ['optional-content visibility is not interpreted','Die Sichtbarkeit von Ebenen wurde nicht ausgewertet.'],
  ['some visible text could not be decoded','Ein Teil des Textes konnte nicht gelesen werden.'],
  ['inline image stops interpretation of a stream','Ein eingebettetes Bild hat das Lesen eines Seitenabschnitts unterbrochen.'],
  ['annotation appearance could not be read','Ein Anmerkungsbild konnte nicht vollständig gelesen werden.'],
]);

// Ein Textbefehl ist kein Wort. Fasse nur direkt benachbarte Teile auf
// derselben Zeile zusammen, und behalte gespeicherte Leerzeichen.
function touching(a,b) {
  if(a.kind!=='text'||b.kind!=='text'||!a.text||!b.text||!a.straight||!b.straight||
     !a.exact||!a.box||a.order+1!==b.order||a.clipped!==b.clipped||a.lang!==b.lang||a.actual!==b.actual)return false;
  const size=Math.min(a.size,b.size), gap=b.x-a.box[2];
  return size>0&&Math.abs(a.y-b.y)<=size*.05&&gap>=-size*.20&&gap<=size*.12;
}
function nextLine(a,b) {
  return a.kind==='text'&&b.kind==='text'&&a.exact&&a.straight&&b.straight&&
    a.lang===b.lang&&a.actual===b.actual&&a.clipped===b.clipped&&a.box&&b.box&&
    b.y<a.y-a.size*.65&&b.y>a.y-a.size*2.35&&b.x<=a.x+a.size*.2&&
    b.x<a.box[2]-a.size&&Math.abs(a.size-b.size)<=a.size*.1;
}
function runs(events,decorativeHyphen=()=>false) {
  const groups=[];
  let prev;
  for(const event of events) {
    const sameLine=prev&&touching(prev,event);
    const wrap=prev&&!sameLine&&nextLine(prev,event)&&prev.order+1===event.order&&
      /[\p{L}\p{M}]\u00ad?$/u.test(prev.text??'')&&/^\p{Ll}/u.test(event.text??'')&&
      (prev.text.endsWith('\u00ad')||decorativeHyphen(prev));
    if(sameLine||wrap) {
      const last=groups.at(-1), a=last.box,b=event.box;
      if(wrap&&last.text.endsWith('\u00ad'))last.text=last.text.slice(0,-1);
      last.text+=event.text;
      last.box=a&&b?[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]:a??b;
    } else groups.push({kind:event.kind,text:event.text??null,box:event.box});
    prev=event;
  }
  return groups;
}

export function read(file) {
  const core=readPDF(file), {get,catalog,root,stream,raw}=core;
  const issues=new Set([...core.issues,...core.appearanceIssues].map(x=>
    labels.get(x)??'Ein Teil der PDF-Struktur konnte nicht zuverlässig ausgewertet werden.'));
  if(!root) issues.add('Die PDF enthält keine Lesestruktur (Tags).');
  if(!core.pages.length) throw Error('Die PDF enthält keine Seiten.');
  function plain(x, depth=0, seen=new Set()) {
    if(x===undefined) return null;
    if(depth>12) return '[Tiefe begrenzt]';
    if(isRef(x)) {
      if(seen.has(x)) return {ref:x};
      const next=new Set(seen); next.add(x);
      return plain(get(x),depth+1,next);
    }
    if(Array.isArray(x)) return x.map(v=>plain(v,depth+1,seen));
    if(x&&typeof x==='object') return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,plain(v,depth+1,seen)]));
    return typeof x==='string'&&/^[ub]:/.test(x)?pdfString(x):x;
  }
  const selected=(d,keys)=>Object.fromEntries(keys.filter(k=>d?.[k]!==undefined).map(k=>[k,plain(d[k])]));
  const info=get(raw.trailer?.value?.['/Info']);
  const xml=core.titleSource()?.xml??'';
  const entities={'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"};
  const decode=s=>s.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi,m=>{
    if(entities[m]) return entities[m];
    const n=m[2]==='x'?parseInt(m.slice(3),16):Number(m.slice(2,-1));
    return n>0&&n<=0x10ffff?String.fromCodePoint(n):m;
  });
  const dc=xml.match(/\bxmlns:([\w.-]+)\s*=\s*["']http:\/\/purl\.org\/dc\/elements\/1\.1\/["']/)?.[1];
  const rdf=xml.match(/\bxmlns:([\w.-]+)\s*=\s*["']http:\/\/www\.w3\.org\/1999\/02\/22-rdf-syntax-ns#["']/)?.[1];
  const regexName=n=>n.replace(/\./g,'\\.');
  const xt=dc?regexName(dc)+':title':null;
  const body=xt?xml.match(new RegExp('<'+xt+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+xt+'\\s*>'))?.[1]:null;
  const candidates=rdf?[...(body??'').matchAll(new RegExp('<'+regexName(rdf)+':li\\b([^>]*)>([^<]*)</'+regexName(rdf)+':li>','g'))]:[];
  const xmpTitle=(candidates.find(m=>/xml:lang\s*=\s*["']x-default["']/.test(m[1]))??candidates[0])?.[2]
    ?? (body&&!body.includes('<')?body:null)
    ?? (xt?xml.match(new RegExp('\\s'+xt+'\\s*=\\s*(["\'])([^<]*?)\\1'))?.[2]:null);
  const title=xmpTitle?.trim()?decode(xmpTitle.trim()):pdfString(get(info?.['/Title']))||null;
  const pages=core.pages.map(p=>{
    const hyphens=new Map();
    for(const m of p.marks) if(m.artifact)for(const e of m.events) {
      if(e.kind!=='text'||!e.straight||!/^[-\u00ad\u2010]$/u.test(e.text))continue;
      const row=Math.round(e.y);
      if(!hyphens.has(row))hyphens.set(row,[]);
      hyphens.get(row).push(e);
    }
    const decorativeHyphen=e=>{
      const row=Math.round(e.y),max=e.size*.15;
      for(let y=row-1;y<=row+1;y++)if(hyphens.get(y)?.some(h=>
        Math.abs(h.y-e.y)<=Math.min(.9,e.size*.07)&&Math.abs(h.x-e.box[2])<=max&&
        Math.abs(h.size-e.size)<=max))return true;
      return false;
    };
    const summary=(events,wrapped=false)=>({
      text:runs(events,wrapped?decorativeHyphen:undefined)
        .filter(e=>e.kind==='text'&&e.text?.trim()).map(e=>e.text.trim()).join(' | '),
      objects:events.filter(e=>e.kind!=='text').map(e=>e.kind),
    });
    const annotation=r=>{
      const d=get(r);
      return {id:isRef(r)?r:null,box:pageBox(p,get(d?.['/Rect'])),
        attributes:selected(d,['/Subtype','/Contents','/Lang','/T','/TU','/F','/StructParent','/FT','/Dest'])};
    };
    const annotations=p.annotations.map(annotation);
    const roots=[], continued=[];
    function walk(node, list, lang) {
      if(Object.hasOwn(node,'rawRole')) {
        const items=[];
        const language=node.ownLang||lang||null;
        // Die Datei selbst bezeichnet den separat markierten Strich als weich.
        // Die ursprünglichen Tags und Zitatanker bleiben unverändert.
        for(let i=1;i+1<node.items.length;i++) {
          const [left,mid,right]=node.items.slice(i-1,i+2);
          if(!left.events||!right.events||left.page!==p.n||right.page!==p.n||
             pdfString(get(mid.dict?.['/ActualText']))!=='\u00ad'||mid.items?.length!==1)continue;
          const bridge=mid.items[0].events;
          if(!bridge||bridge.length!==1)continue;
          const [h]=bridge, a=left.events.at(-1),b=right.events[0];
          if(!a||!b||!nextLine(a,b)||a.order+1!==h.order||h.order+1!==b.order||
             !/^[-\u00ad\u2010]$/u.test(h.text??'')||Math.abs(h.y-a.y)>a.size*.08||
             Math.abs(h.x-a.box[2])>a.size*.18)continue;
          const start=runs(left.events).at(-1)?.text?.match(/[\p{L}\p{M}]+$/u)?.[0];
          const end=runs(right.events)[0]?.text?.match(/^\p{Ll}[\p{L}\p{M}]*/u)?.[0];
          if(start&&end)continued.push({id:node.object,text:start+end,
            box:pageBox(p,[Math.min(a.box[0],b.box[0]),Math.min(a.box[1],b.box[1]),
              Math.max(a.box[2],b.box[2]),Math.max(a.box[3],b.box[3])])});
        }
        for(const child of node.items) walk(child,items,language);
        if(items.length||node.page===p.n||(p.n===1&&node.page==null&&node.items.length===0))
          list.push({kind:'tag',id:node.object,role:node.role,originalRole:node.rawRole,language,
            attributes:{...selected(node.dict,['/Alt','/ActualText','/E','/T','/ID','/NS']),resolved:plain(core.attributes(node))},
            box:node.page===p.n?pageBox(p,node.box):null,items});
      } else if(node.page===p.n) {
        if(node.missing) list.push({kind:'unresolved',mcid:node.mcid,box:null});
        else if(node.events) list.push({kind:'content',id:node.object,mcid:node.mcid,box:pageBox(p,node.box),
          language:node.lang||lang||null,actualText:node.actual||null,...summary(node.events,true)});
        else list.push({kind:'object',...annotation(node.object)});
      }
    }
    for(const n of core.nodes) if(!n.parent) walk(n,roots,core.lang);
    const unmarked=runs(p.unmarked).map(e=>({kind:e.kind,text:e.text??null,box:pageBox(p,e.box)}));
    const artifacts=p.marks.filter(m=>m.artifact).map(m=>({id:m.object,box:pageBox(p,m.box??get(m.props?.['/BBox'])),
      attributes:selected(m.props,['/Type','/Subtype','/BBox','/Attached']),...summary(m.events)}));
    const detached=p.marks.filter(m=>!m.node&&!m.artifact&&m.events.length).map(m=>({
      id:m.object,box:pageBox(p,m.box),actualText:m.actual||null,...summary(m.events),
    }));
    const appearanceText=p.appearances.map(a=>({
      id:isRef(a.id)?a.id:null,box:pageBox(p,a.box),...summary(a.events),
    })).filter(x=>x.text);
    const textOf=(n)=>n.items.flatMap(x=>x.events?summary(x.events).text:x.items?textOf(x):[]).filter(Boolean);
    return {number:p.n,language:p.lang,tree:roots,annotations,artifacts,unmarked,
      ...(detached.length?{detached}:{}),
      ...(continued.length?{continued}:{}),
      ...(appearanceText.length?{appearanceText}:{}),
      headings:core.nodes.filter(n=>n.page===p.n&&/^\/H(?:\d+)?$/.test(n.role??'')).map(n=>({
        role:n.role,text:pdfString(n.dict['/ActualText'])||textOf(n).join(' | '),
      }))};
  });
  function hierarchy(r, edge, fields, seen=new Set(), depth=0, inherited={}) {
    if(depth>64||seen.has(r)) {issues.add('Eine Liste in der PDF ist verschachtelt oder enthält einen Kreis.');return null;}
    const d=get(r); if(!d) return null;
    seen.add(r);
    const effective={...inherited,...selected(d,['/FT','/Ff','/V','/DV'])};
    const node={id:isRef(r)?r:null,...selected(d,fields),effective,
      children:arr(get(d[edge])).map(k=>hierarchy(k,edge,fields,seen,depth+1,effective)).filter(Boolean)};
    seen.delete(r); return node;
  }
  const scripts=[],inventory=[];
  // Inventory only. Enumerating all qpdf objects also finds indirect actions beyond the catalog.
  const scan=(v,origin,depth=0)=>{
    if(!v||typeof v!=='object'||depth>64) return;
    if(v['/S']==='/JavaScript' || Object.hasOwn(v,'/JS')) {
      const r=v['/JS'];
      let code=pdfString(get(r))||null;
      if(code==null&&isRef(r)) try {code=unicode(Buffer.from(stream(r),'latin1'));} catch {code=null;}
      scripts.push({origin,code:code??null});
      inventory.push({origin,code:code??null,dict:v});
    }
    for(const x of Object.values(v)) scan(x,origin,depth+1);
  };
  for(const [key,entry] of Object.entries(raw)) scan(entry.value??entry.stream?.dict,key);
  const threads=arr(get(catalog['/Threads'])).map(r=>{
    const thread=get(r), beads=[], seen=new Set();
    for(let b=thread?.['/F'];b&&!seen.has(b);b=get(b)?.['/N']){
      if(beads.length>=10000) {issues.add('Eine Artikelkette ist zu lang.');break;}
      seen.add(b);
      const d=get(b);
      beads.push({id:isRef(b)?b:null,page:core.pages.find(p=>p.ref===d?.['/P'])?.n??null,rectangle:plain(d?.['/R'])});
    }
    return {id:isRef(r)?r:null,info:selected(get(thread?.['/I']),['/Title','/Subject']),beads};
  });
  const oc=get(catalog['/OCProperties']), ocg=arr(get(oc?.['/OCGs']));
  const layers=oc?{groups:ocg.map(r=>({id:isRef(r)?r:null,...selected(get(r),['/Name','/Intent','/Usage'])})),
    defaults:selected(get(oc['/D']),['/Name','/BaseState','/ON','/OFF','/Order','/Locked']),
    configurations:arr(get(oc['/Configs'])).map(r=>selected(get(r),['/Name','/BaseState','/ON','/OFF','/Order']))}:null;
  const form=get(catalog['/AcroForm']);
  const document={title,language:core.lang,roleMap:plain(get(root?.['/RoleMap'])??{}),
    parentTree:[...core.parentTree].map(([key,v])=>({key,references:arr(Array.isArray(get(v))?get(v):v)})),
    formFields:arr(get(form?.['/Fields'])).map(r=>hierarchy(r,'/Kids',
      ['/T','/TU','/FT','/Ff','/V','/DV','/Opt','/Subtype','/Rect'])).filter(Boolean),
    scripts,threads,layers,pages,issues:[...issues]};
  inspectEvidence(core,document,pageBox,inventory);
  return {document,core};
}

export function renderPages(file, path, count) {
  mkdirSync(path,{recursive:true});
  const prefix=join(path,'page');
  try {
    execFileSync('pdftoppm',['-cropbox','-scale-to','1100','-jpeg','-jpegopt','quality=83',resolve(file),prefix],
      {stdio:['ignore','pipe','pipe'],timeout:180000,maxBuffer:2**20,env:localToolEnv()});
  } catch {throw Error('Die Seitenbilder konnten nicht erstellt werden (pdftoppm).');}
  const images=readdirSync(path).filter(x=>/^page-\d+\.jpg$/.test(x)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  if(images.length!==count) throw Error('Die Zahl der Seitenbilder stimmt nicht mit der PDF überein.');
  return images.map(name=>readFileSync(join(path,name)));
}
