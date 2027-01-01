import { readFileSync } from 'node:fs';
import { lexer, isBytes } from './syntax.mjs';
import { dict, nonnull } from './pdf.mjs';
// ISO 32000-1 Table 119's PDF 1.5 column (the last column, carried into 1.7).
const groups=[
  [0,'GB-EUC GBpc-EUC B5pc ETen-B5 ETenms-B5 CNS-EUC KSC-EUC KSCpc-EUC'],
  [1,'83pv-RKSJ 90pv-RKSJ Add-RKSJ EUC KSCms-UHC KSCms-UHC-HW UniKS-UCS2'],
  [2,'GBK-EUC GBKp-EUC 90ms-RKSJ 90msp-RKSJ Ext-RKSJ UniKS-UTF16'],
  [3,'HKscs-B5 UniCNS-UCS2'],
  [4,'GBK2K UniGB-UCS2 UniGB-UTF16 UniCNS-UTF16 UniJIS-UCS2 UniJIS-UCS2-HW'],
  [5,'UniJIS-UTF16'],
];
const predefined=new Map([['/H',1],['/V',1],['/Identity-H',0],['/Identity-V',0]]);
for(const [n,g] of groups)for(const x of g.split(' ')) {
  predefined.set('/'+x+'-H',n);
  if(x!=='83pv-RKSJ'&&x!=='90pv-RKSJ') predefined.set('/'+x+'-V',n);
}
export {predefined};
const identity=s=>s==='/Identity-H'||s==='/Identity-V';
const numeric=s=>s.length>0&&s.length<=4?s.readUIntBE(0,s.length):NaN;
function parse(bytes) {
  const l=lexer(bytes), spaces=[], normal=[], fallback=[], uses=[];
  let t, previous, supplement, wmode;
  while((t=l.next())!==undefined) {
    const op=t?.op;
    if(op==='usecmap'&&typeof previous==='string') uses.push(previous);
    if(t==='/Supplement') {
      const v=l.next();
      if(Number.isInteger(v)) supplement=v;
      previous=v;continue;
    }
    if(t==='/WMode') {
      const v=l.next();
      if(Number.isInteger(v)) wmode=v;
      previous=v;continue;
    }
    if(t?.pairs && previous==='/CIDSystemInfo') {
      const i=t.pairs.indexOf('/Supplement');
      if(i>=0&&Number.isInteger(t.pairs[i+1])) supplement=t.pairs[i+1];
    }
    if(op&&['begincodespacerange','begincidchar','begincidrange','beginnotdefchar','beginnotdefrange'].includes(op)) {
      const end='end'+op.slice(5);
      while(true) {
        const x=l.next();
        if(x?.op===end) break;
        if(!isBytes(x)) throw Error('Invalid CMap source code');
        const high=op.endsWith('range')?l.next():x;
        if(!isBytes(high)||x.length!==high.length)throw Error('Invalid CMap range');
        const lo=numeric(x),hi=numeric(high);
        if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi<lo) throw Error('Unsupported or invalid CMap range');
        if(op==='begincodespacerange') spaces.push([x.length,lo,hi]);
        else {
          const v=l.next();
          if(!Number.isInteger(v)||v<0||v>65535) throw Error('Invalid CMap CID');
          (op.includes('notdef')?fallback:normal).push([x.length,lo,hi,v,op==='begincidrange']);
        }
      }
    }
    previous=t;
  }
  return {spaces,normal,fallback,uses,wmode,supplement};
}
const named=new Map();
function namedMap(s,active=new Set()) {
  if(identity(s)) return {spaces:[[2,0,65535]],normal:[[2,0,65535,0,true]],fallback:[],wmode:s.endsWith('-V')?1:0,supplement:0};
  if(named.has(s)) return named.get(s);
  if(!predefined.has(s)&&!/^\/[A-Za-z0-9-]+$/.test(s)) throw Error('Unsupported predefined CMap');
  if(active.has(s)) throw Error('Cyclic predefined CMap');
  let bytes;
  try {bytes=readFileSync(new URL('../data/cmaps/'+s.slice(1),import.meta.url));}
  catch {throw Error('Predefined CMap data unavailable for '+s);}
  const p=parse(bytes), bases=p.uses.map(u=>namedMap(u,new Set([...active,s])));
  const value=combine(p,bases);
  named.set(s,value); return value;
}
function combine(p,bases) {
  return {spaces:[...p.spaces,...bases.flatMap(b=>b.spaces)],normal:[...p.normal,...bases.flatMap(b=>b.normal)],
    fallback:[...p.fallback,...bases.flatMap(b=>b.fallback)],wmode:p.wmode??bases[0]?.wmode??0,
    supplement:p.supplement??bases[0]?.supplement};
}
export function cmap(pdf,raw,active=new Set()) {
  const v=pdf.val(raw);
  if(typeof v==='string'&&v.startsWith('/')) return namedMap(v);
  if(!dict(v)||!pdf.isStream(raw)) throw Error('Type 0 Encoding CMap unavailable');
  if(active.has(v)) throw Error('Circular CMap inheritance');
  const p=parse(pdf.stream(raw)), use=v['/UseCMap'];
  const map=combine(p,nonnull(pdf.val(use))?[cmap(pdf,use,new Set([...active,v]))]:p.uses.map(s=>namedMap(s)));
  const w=pdf.get(v,'WMode');
  if(Number.isInteger(w)) map.wmode=w;
  if(!map.spaces.length) throw Error('CMap codespace unavailable');
  return map;
}
export function supplement(pdf,raw) {
  const v=pdf.val(raw);
  if(typeof v==='string') {
    if(!predefined.has(v)) throw Error('PDF 1.7 predefined CMap not recognized');
    return predefined.get(v);
  }
  const n=pdf.get(pdf.get(v,'CIDSystemInfo'),'Supplement');
  if(!Number.isInteger(n)||n<0) throw Error('CMap dictionary has no valid CIDSystemInfo Supplement');
  return n;
}
export function* decode(map,bytes) {
  const lengths=[...new Set(map.spaces.map(x=>x[0]))].sort((a,b)=>a-b);
  const look=(rows,l,v)=>{
    const m=rows.find(([n,lo,hi])=>n===l&&lo<=v&&v<=hi);
    return m ? m[3]+(m[4]?v-m[1]:0) : null;
  };
  for(let i=0;i<bytes.length;) {
    let length=0,value;
    for (const l of lengths) {
      if(i+l>bytes.length) break;
      const n=bytes.readUIntBE(i,l);
      if(map.spaces.some(([x,lo,hi])=>x===l&&lo<=n&&n<=hi)) {length=l;value=n;break;}
    }
    if(!length) {
      let candidates=map.spaces;
      for(let n=1;n<=4&&i+n<=bytes.length;n++) {
        const v=bytes.readUIntBE(i,n);
        const matches=candidates.filter(([l,lo,hi])=>l>=n&&
          Math.floor(lo/2**(8*(l-n)))<=v&&v<=Math.floor(hi/2**(8*(l-n))));
        if(!matches.length)break;
        candidates=matches;
      }
      length=Math.min(bytes.length-i,...candidates.map(x=>x[0]));
      value=bytes.readUIntBE(i,length);
      yield {length,value,cid:0,alternate:null}; i+=length;continue;
    }
    const alternate=look(map.fallback,length,value);
    yield {length,value,cid:look(map.normal,length,value)??alternate??0,alternate};
    i+=length;
  }
}

export function* reachableFonts(pdf) {
  const seen=new Set(), resSeen=new Set(), nodes=new Set();
  function* font(r,page) {
    const n=pdf.val(r);
    if(!dict(n)||seen.has(n))return;
    seen.add(n); yield {raw:r,n,page};
    if(pdf.get(n,'Subtype')==='/Type3')yield* resources(n['/Resources'],page);
  }
  function* resources(r,page) {
    const n=pdf.val(r);
    if(!dict(n)||resSeen.has(n))return;
    resSeen.add(n);
    const fs=pdf.get(n,'Font');
    if(dict(fs))for(const f of Object.values(fs))yield* font(f,page);
    for(const k of ['XObject','Pattern']) {
      const os=pdf.get(n,k);
      if(dict(os))for(const o of Object.values(os))yield* container(o,page);
    }
    const gs=pdf.get(n,'ExtGState');
    if(dict(gs))for(const g of Object.values(gs)) {
      const fontItem=pdf.get(g,'Font');
      if(Array.isArray(fontItem))yield* font(fontItem[0],page);
      yield* container(pdf.get(g,'SMask')?.['/G'],page);
    }
  }
  function* container(r,page) {
    const n=pdf.val(r);
    if(!dict(n)||nodes.has(n))return;
    nodes.add(n); yield* resources(n['/Resources'],page);
  }
  for(const p of pdf.pages()) {
    yield* resources(p.inherited['/Resources'],p.page);
    for(const a of pdf.list(p.n['/Annots'])) {
      const ap=pdf.get(a,'AP');
      if(dict(ap))for(const r of Object.values(ap)){
        if(pdf.isStream(r))yield* container(r,p.page);
        else if(dict(pdf.val(r)))for(const rr of Object.values(pdf.val(r)))yield* container(rr,p.page);
      }
    }
  }
  yield* resources(pdf.get(pdf.catalog,'AcroForm')?.['/DR'],null);
}
