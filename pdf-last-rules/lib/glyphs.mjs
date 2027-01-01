import { dict, nonnull } from './pdf.mjs';
import { tab, unicode, macCode } from './font-tables.mjs';
import { cmap, decode } from './cmap.mjs';
import { sfnt } from './sfnt.mjs';
import { cff } from './cff.mjs';
import { type1 } from './type1.mjs';
import { instructions } from './content.mjs';

const notdef={notdef:true};
const base14=/^\/(?:Times-(?:Roman|Bold|Italic|BoldItalic)|(?:Helvetica|Courier)(?:-Bold|-Oblique|-BoldOblique)?|Symbol|ZapfDingbats)$/;
function desc(pdf,n){return pdf.get(n,'FontDescriptor');}
function fontFile(pdf,d){
  for(const key of ['/FontFile','/FontFile2','/FontFile3']){
    const f=d?.[key];
    if(!nonnull(pdf.val(f)))continue;
    const b=pdf.stream(f),sub=pdf.get(f,'Subtype');
    if(key==='/FontFile2'||sub==='/OpenType'){
      const t=sfnt(b);
      return t.cff?{sf:t,cff:cff(t.cff)}:{sf:t};
    }
    if(key==='/FontFile3') {
      if(sub==='/Type1C'||sub==='/CIDFontType0C')return {cff:cff(b)};
      throw Error('Unsupported FontFile3 format');
    }
    return {t1:type1(b,pdf.get(f,'Length1'),pdf.get(f,'Length2'))};
  }
  return {};
}
function encoding(pdf,font,base,tt=false) {
  const e=pdf.get(font,'Encoding'), dictEnc=dict(e), name=dictEnc?pdf.get(e,'BaseEncoding'):e;
  const lookup=typeof name==='string'&&name.startsWith('/')?tab[name.slice(1)]:null;
  if(nonnull(name)&&!lookup)throw Error('Unrecognized simple font Encoding');
  const arr=(lookup??base??Array(256).fill(null)).slice();
  if(dictEnc) {
    const dif=pdf.get(e,'Differences');
    if(nonnull(dif)&&!Array.isArray(dif))throw Error('Invalid font Encoding Differences');
    let c=-1;
    for(const r of dif??[]) {
      const x=pdf.val(r);
      if(Number.isInteger(x))c=x;
      else if(typeof x==='string'&&x[0]==='/'&&c>=0&&c<=255)arr[c++]=x.slice(1)||'.notdef';
      else throw Error('Invalid font Encoding Differences');
    }
    if(tt)for(let i=0;i<256;i++)if(!arr[i])arr[i]=tab.StandardEncoding[i];
  }
  return arr;
}
function trueTypeGlyph(t,code,g,symbolic) {
  const m=(p,e)=>t.maps.find(x=>x.platform===p&&x.encoding===e);
  const sym=m(3,0), win=m(3,1), mac=m(1,0);
  if(symbolic) {
    if(sym){
      const candidates=[0,0xf000,0xf100,0xf200].filter(h=>{
        for(let i=0;i<256;i++)if(sym.get(h+i))return true;return false;
      });
      if(candidates.length>1)throw Error('Ambiguous symbolic TrueType cmap range');
      if(candidates.length===1)return sym.get(candidates[0]+code);
      return 0;
    }
    if(mac)return mac.get(code);
    throw Error('Symbolic TrueType mapping not prescribed by PDF 1.7 for these cmap tables');
  }
  if(g==='.notdef')return 0;
  const cp=unicode(g), mc=macCode(g);
  const gid=win?(cp==null?0:win.get(cp)):mac?(mc<0?0:mac.get(mc)):0;
  if(gid)return gid;
  if(t.names.has(g))return t.names.get(g);
  if(!win&&!mac)throw Error('TrueType font lacks a prescribed Unicode or Mac Roman cmap and the glyph name is unavailable');
  return 0;
}
function widths(pdf,font,composite){
  const W=pdf.get(font,composite?'W':'Widths');
  if(!composite) {
    const fd=desc(pdf,font),miss=pdf.get(fd,'MissingWidth')??0, first=pdf.get(font,'FirstChar');
    return {h:c=>Array.isArray(W)&&Number.isInteger(first)&&c>=first&&c-first<W.length?pdf.val(W[c-first]):miss,
      explicit:Array.isArray(W)&&Number.isInteger(first)?W.map((_,i)=>first+i):[]};
  }
  const dw=pdf.get(font,'DW')??1000;
  function entries(raw,step) {
    const ret=[];
    if(nonnull(raw)&&!Array.isArray(raw))throw Error('Invalid CID PDF width array');
    for(let i=0;i<(raw?.length??0);){
      const a=pdf.val(raw[i++]),x=pdf.val(raw[i++]);
      if(!Number.isInteger(a)||a<0||a>65535)throw Error('Invalid CID start in width array');
      if(Array.isArray(x)) {
        if(x.length%step||a+x.length/step>65536)throw Error('Invalid CID width array length');
        ret.push({lo:a,hi:a+x.length/step-1,get:c=>pdf.val(x[(c-a)*step])});
      }else {
        if(!Number.isInteger(x)||x<a||x>65535||i+step>raw.length)throw Error('Invalid CID range in width array');
        const w=pdf.val(raw[i]);i+=step;ret.push({lo:a,hi:x,get:()=>w});
      }
    }
    return ret;
  }
  const h=entries(W,1);
  return {h:c=>h.find(r=>r.lo<=c&&c<=r.hi)?.get(c)??dw,
    *cids(){const seen=new Set();for(const r of h)for(let i=r.lo;i<=r.hi;i++)if(!seen.has(i)){seen.add(i);yield i;}}};
}
const cache=new WeakMap();
export function hasEmbeddedFont(pdf,f) {
  const subtype=pdf.get(f,'Subtype');
  if(subtype==='/Type3')return true;
  const ds=subtype==='/Type0'?pdf.get(f,'DescendantFonts'):null;
  if(subtype==='/Type0'&&!Array.isArray(ds))throw Error('Type 0 descendant font unavailable');
  const fd=desc(pdf,ds?ds[0]:f);
  return ['/FontFile','/FontFile2','/FontFile3'].some(k=>nonnull(pdf.val(fd?.[k])));
}
export function model(pdf,f) {
  if(!cache.has(pdf))cache.set(pdf,new Map());
  const c=cache.get(pdf);
  if(c.has(f))return c.get(f);
  const m=build(pdf,f);c.set(f,m);return m;
}
function build(pdf,f) {
  const subtype=pdf.get(f,'Subtype'), type0=subtype==='/Type0', type3=subtype==='/Type3';
  const ds=type0?pdf.get(f,'DescendantFonts'):null;
  const d=type0?(Array.isArray(ds)?pdf.val(ds[0]):null):f;
  if(!dict(d))throw Error('Type 0 descendant font unavailable');
  const fd=desc(pdf,d), s=pdf.get(d,'Subtype'), isTT=subtype==='/TrueType';
  const flags=pdf.get(fd,'Flags')??0, baseName=pdf.get(f,'BaseFont');
  const {sf,cff:cf,t1}=type3?{}:fontFile(pdf,fd);
  const embedded=Boolean(sf||cf||t1||type3);
  const w=()=>widths(pdf,d,type0);
  if(type0) {
    const map=cmap(pdf,f['/Encoding']), mRaw=d['/CIDToGIDMap'], mVal=pdf.val(mRaw);
    if(s!=='/CIDFontType0'&&s!=='/CIDFontType2')throw Error('Unsupported CID font subtype');
    if(s==='/CIDFontType0'&&embedded&&!(cf?.cid))throw Error('CIDFontType0 requires a CID-keyed CFF font program');
    const m=pdf.isStream(mRaw)?pdf.stream(mRaw):null;
    if(s==='/CIDFontType2'&&!m&&nonnull(mVal)&&mVal!=='/Identity')throw Error('Unrecognized CIDToGIDMap');
    const get=c=>{
      if(s==='/CIDFontType0') {
        const id=cf?.lookup.get(c);
        return c===0?0:(cf?id:c);
      }
      const gid=m?(2*c+1<m.length?m.readUInt16BE(2*c):undefined):c;
      return sf&&gid>=sf.count?undefined:gid;
    };
    const resolve=entry=>{
      let c=entry.cid,id=get(c);
      if(id===undefined&&entry.alternate!==null&&entry.alternate!==c){
        const g=get(entry.alternate);
        if(g){id=g;c=entry.alternate;}
      }
      if(!id||c===0)return {...notdef,code:entry.value,cid:c};
      if(!embedded)throw Error('Nonembedded CID font glyph cannot be verified without a substitute font');
      return {id,cid:c,code:entry.value,label:'CID '+c,advance:()=>sf?sf.advance(id):cf.advance(id),
        ratio:sf?()=>sf.advanceRatio(id):null};
    };
    return {embedded,w,vertical:map.wmode===1,type0,resolve,decode:function*(bytes){yield* decode(map,bytes);}};
  }
  if(!['/Type1','/MMType1','/TrueType','/Type3'].includes(subtype))throw Error('Unsupported simple font subtype');
  if(subtype==='/MMType1')throw Error('Multiple Master Type 1 instance widths are not implemented');
  const isSymbol=baseName==='/Symbol',isZapf=baseName==='/ZapfDingbats';
  const e=pdf.get(f,'Encoding');
  if(isTT&&(flags&4)===0&&typeof e==='string'&&e!=='/MacRomanEncoding'&&e!=='/WinAnsiEncoding')
    throw Error('Named non-symbolic TrueType encoding is not prescribed by PDF 1.7 §9.6.6.4');
  const symbolic=isTT&&((flags&4)!==0||!nonnull(e));
  const base=t1?.encoding??cf?.encoding??(isSymbol?tab.SymbolSetEncoding:isZapf?tab.ZapfDingbatsEncoding:
    (isTT||base14.test(baseName??'')||(flags&32))?tab.StandardEncoding:null);
  const enc=symbolic?null:encoding(pdf,f,base,isTT);
  const proc=type3?pdf.get(f,'CharProcs'):null;
  const size=type3?pdf.get(f,'FontMatrix'):null;
  const matrix=Array.isArray(size)?pdf.val(size[0]):null;
  function resolve({value:code}){
    const name=enc?.[code]??'';
    const label='code '+code+(name?' (/'+name+')':'');
    if(symbolic||isTT){
      if(name==='.notdef')return {...notdef,code};
      if(!sf)throw Error('TrueType glyph mapping unavailable without an embedded sfnt');
      if(!symbolic&&!name&&base) return {...notdef,code};
      const gid=trueTypeGlyph(sf,code,name,symbolic);
      if(!gid)return {...notdef,code};
      return {id:gid,code,label,advance:()=>sf.advance(gid),ratio:()=>sf.advanceRatio(gid)};
    }
    if(!name&&!base&&!dict(e)&&!type3)throw Error('Font built-in encoding is unavailable');
    if(!name||name==='.notdef')return {...notdef,code};
    if(type3) {
      const r=proc?.['/'+name];
      if(!pdf.isStream(r))return {...notdef,code};
      return {id:name,code,label,r,advance:()=>{
        for(const [op,a] of instructions(pdf.stream(r)))if(op==='d0'||op==='d1')return a[0];
        throw Error('Type 3 glyph program has no width operator');
      },scale:Number.isFinite(matrix)?Math.abs(matrix)*1000:null};
    }
    if(t1)return t1.chars.has(name)?{id:name,code,label,advance:()=>t1.advance(name)}:{...notdef,code};
    if(cf) {
      const gid=cf.lookup.get(name);
      return gid?{id:gid,code,label,advance:()=>sf?sf.advance(gid):cf.advance(gid),
        ratio:sf?()=>sf.advanceRatio(gid):null}:{...notdef,code};
    }
    if(base14.test(baseName??'')) {
      const b=isSymbol?tab.SymbolSetEncoding:isZapf?tab.ZapfDingbatsEncoding:tab.StandardEncoding;
      // Outside the base encoding, a standard font can still own the glyph;
      // its actual substitute program is viewer-specific.
      if(b.includes(name))return {id:name,code,label};
      throw Error('Unembedded standard-font glyph is outside its base encoding');
    }
    throw Error('Unembedded simple font glyph unavailable');
  }
  return {embedded,w,type0:false,vertical:false,resolve,decode:function*(bytes){for(const value of bytes)yield {value};}};
}
