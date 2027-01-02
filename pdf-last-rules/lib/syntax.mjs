// Byte-preserving tokens for qpdf object dumps, content streams and CMap data.
const white = ch => ch === '\0' || ch === '\t' || ch === '\n' || ch === '\f' || ch === '\r' || ch === ' ';
const ws = /[\0\t\n\f\r ]/g;
const delim = c => c != null && '()<>[]{}/%'.includes(c);
export const isBytes = x => Buffer.isBuffer(x);
export const operator = x => x && typeof x === 'object' && typeof x.op === 'string';
export function lexer(buf) {
  const s = buf.toString('latin1');
  let i = 0;
  const read = depth => {
    if (depth > 100) throw Error('PDF token nesting limit');
    while (i < s.length) {
      if (white(s[i])) {i++; continue;}
      if (s[i] === '%') { while (i < s.length && s[i] !== '\r' && s[i] !== '\n') i++; continue; }
      break;
    }
    if (i >= s.length) return undefined;
    const c=s[i++];
    if (c === '(') {
      const b=[]; let n=1;
      while (i<s.length && n) {
        let l=s[i++];
        if (l === '\\') {
          l=s[i++];
          const escapes={n:10,r:13,t:9,b:8,f:12};
          if (l === '\r' || l === '\n') {
            if (l === '\r' && s[i] === '\n') i++;
          } else if (Object.hasOwn(escapes,l)) b.push(escapes[l]);
          else if (l && /[0-7]/.test(l)) {
            let oct=l;
            while (oct.length<3 && i<s.length && /[0-7]/.test(s[i])) oct+=s[i++];
            b.push(parseInt(oct,8)&255);
          } else if (l) b.push(l.charCodeAt(0));
          continue;
        }
        if (l==='(') n++;
        if (l===')' && --n===0) break;
        if (l==='\r') {if (s[i]==='\n') i++; l='\n';}
        b.push(l.charCodeAt(0));
      }
      if (n) throw Error('Unclosed PDF literal string');
      return Buffer.from(b);
    }
    if (c==='<' && s[i]!=='<') {
      const j=s.indexOf('>',i);
      if (j<0) throw Error('Unclosed PDF hex string');
      let hex=s.slice(i,j).replace(ws,''); i=j+1;
      if (!/^[\da-f]*$/i.test(hex)) throw Error('Invalid PDF hex string');
      if (hex.length%2) hex+='0';
      return Buffer.from(hex,'hex');
    }
    if (c==='<' && s[i]==='<') {
      i++; const values=[];
      while (true) {
        const x=read(depth+1);
        if (x?.op==='>>') return {pairs:values};
        if (x===undefined) throw Error('Unclosed PDF dictionary');
        values.push(x);
      }
    }
    if (c==='[' || c==='{') {
      const end=c==='['?']':'}', out=[];
      while (true) {
        const x=read(depth+1);
        if (x?.op===end) return c==='['?out:{proc:out};
        if (x===undefined) throw Error('Unclosed PDF array or procedure');
        out.push(x);
      }
    }
    if (c==='>' && s[i]==='>') {i++; return {op:'>>'};}
    if (c==='/' || !delim(c)) {
      const from=i-1;
      while (i<s.length && !white(s[i]) && !delim(s[i])) i++;
      const word=s.slice(from,i);
      if (c==='/') return word.replace(/#([\da-f]{2})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)));
      if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(word)) return Number(word);
      if (word==='null') return null;
      if (word==='true' || word==='false') return word==='true';
      return {op:word};
    }
    return {op:c};
  };
  return {
    next:()=>read(0),
    inlineImage() {
      const props=new Map();
      while (true) {
        const k=read(0);
        if (k?.op==='ID') break;
        if (typeof k!=='string' || !k.startsWith('/')) throw Error('Invalid inline-image dictionary');
        const v=read(0); if(v===undefined) throw Error('Truncated inline image');
        props.set(k,v);
      }
      if (!white(s[i])) throw Error('Missing inline-image separator');
      i++;
      const start=i, w=props.get('/W')??props.get('/Width'), h=props.get('/H')??props.get('/Height');
      const mask=props.get('/IM')??props.get('/ImageMask'), bits=mask?1:props.get('/BPC')??props.get('/BitsPerComponent');
      const cs=props.get('/CS')??props.get('/ColorSpace');
      const comps=mask?1:({'/G':1,'/DeviceGray':1,'/RGB':3,'/DeviceRGB':3,'/CMYK':4,'/DeviceCMYK':4})[cs];
      const filter=props.get('/F')??props.get('/Filter');
      const outer=Array.isArray(filter)?filter[0]:filter;
      if (!outer && [w,h,bits,comps].every(x=>Number.isSafeInteger(x)&&x>0)) i+=Math.ceil(w*bits*comps/8)*h;
      else if (outer==='/AHx' || outer==='/ASCIIHexDecode' || outer==='/A85' || outer==='/ASCII85Decode') {
        const end=(outer==='/AHx'||outer==='/ASCIIHexDecode')?'>':'~>', j=s.indexOf(end,start);
        if(j<0) throw Error('Truncated ASCII inline image');
        i=j+end.length;
      } else if(outer==='/Fl'||outer==='/FlateDecode') {
        try {
          const r=inflateSync(buf.subarray(i),{info:true,maxOutputLength:16*1024*1024});
          i+=r.engine.bytesWritten;
        } catch {throw Error('Inline Flate image unreadable or exceeds decode limit');}
      } else if(outer==='/RL'||outer==='/RunLengthDecode') {
        while(i<s.length&&buf[i]!==128)i+=buf[i]<=127?buf[i]+2:2;
        if(i>=s.length)throw Error('Inline RunLength image has no end marker');
        i++;
      } else throw Error('Cannot delimit inline image for this filter or color space');
      if (!white(s[i])) throw Error('Inline image length does not reach EI');
      if (read(0)?.op!=='EI') throw Error('Inline image missing EI');
    }
  };
}
export function pdfDictValue(token,key) {
  const a=token?.pairs;
  if (!a) return undefined;
  for (let i=0;i<a.length;) {
    const k=a[i++], v=a[i++];
    const indirect=Number.isInteger(v)&&Number.isInteger(a[i])&&a[i+1]?.op==='R';
    const value=indirect?v+' '+a[i]+' R':v;
    i+=indirect?2:0;
    if (k===key) return value;
  }
}
export function pdfArrayValue(a,index) {
  if(!Array.isArray(a))return undefined;
  for(let i=0,k=0;i<a.length;k++){
    const v=a[i++];
    const indirect=Number.isInteger(v)&&Number.isInteger(a[i])&&a[i+1]?.op==='R';
    const value=indirect?v+' '+a[i]+' R':v;
    i+=indirect?2:0;
    if(k===index)return value;
  }
}
import { inflateSync } from 'node:zlib';
