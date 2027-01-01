// Content syntax, not the PDF file container. Byte strings remain Buffers.
export function* tokens(buffer, depth = 0) {
  const s = buffer.toString('latin1');
  let i = 0;
  const ws = c => c !== undefined && /[\0\t\n\f\r ]/.test(c);
  const delim = c => c === undefined || ws(c) || '()<>[]{}/%'.includes(c);
  function skip() {
    while (i < s.length) {
      if (ws(s[i])) i++;
      else if (s[i] === '%') while (i < s.length && !/[\r\n]/.test(s[i])) i++;
      else break;
    }
  }
  function name() {
    const start = i++;
    while (!delim(s[i])) i++;
    return s.slice(start,i).replace(/#([\da-f]{2})/gi, (_,h)=>String.fromCharCode(parseInt(h,16)));
  }
  function item(level) {
    if (level > 64) throw Error('content operand nesting limit');
    const c = s[i];
    if (c === '/') return name();
    if (c === '(') {
      let n=1, out=[]; i++;
      while (i < s.length && n) {
        let b=s[i++];
        if (b==='\\') {
          b=s[i++];
          if (b===undefined) break;
          if (b==='\r' || b==='\n') { if (b==='\r' && s[i]==='\n') i++; continue; }
          if (/[0-7]/.test(b)) {
            for(let k=0;k<2 && s[i] && /[0-7]/.test(s[i]);k++) b+=s[i++];
            out.push(parseInt(b,8)&255); continue;
          }
          b=({n:'\n',r:'\r',t:'\t',b:'\b',f:'\f'})[b]??b;
        } else if (b==='(') n++;
        else if (b===')' && --n===0) break;
        else if (b==='\r') { if(s[i]==='\n') i++; b='\n'; }
        out.push(b.charCodeAt(0));
      }
      if(n) throw Error('unterminated literal string');
      return Buffer.from(out);
    }
    if (c==='<' && s[i+1]!=='<') {
      const end=s.indexOf('>',++i);
      if(end<0) throw Error('unterminated hex string');
      let h=s.slice(i,end).replace(/[\0\t\n\f\r ]/g,''); i=end+1;
      if(!/^[a-f\d]*$/i.test(h)) throw Error('invalid hex string');
      if(h.length%2) h+='0';
      return Buffer.from(h,'hex');
    }
    if (c==='[' || s.startsWith('<<',i)) {
      const arr=c==='[', close=arr?']':'>>', out=arr?[]:Object.create(null);
      i+=arr?1:2; skip();
      while(i<s.length && !s.startsWith(close,i)) {
        if(arr) out.push(item(level+1));
        else {
          if(s[i]!=='/') throw Error('content dictionary key is not a name');
          const k=name(); skip(); out[k]=item(level+1);
        }
        skip();
      }
      if(!s.startsWith(close,i)) throw Error('unterminated compound operand');
      i+=close.length;
      return out;
    }
    const start=i;
    while (!delim(s[i])) i++;
    if(i===start) throw Error('unexpected content delimiter');
    const w=s.slice(start,i);
    if(/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(w)) return Number(w);
    if(w==='true'||w==='false') return w==='true';
    if(w==='null') return null;
    return {word:w};
  }
  while (true) {
    skip(); if(i>=s.length) break;
    const t=item(depth);
    if(t?.word==='BI') {
      // Inline images have no universally unambiguous end delimiter.
      // Do not guess, because a mistaken end can change subsequent MCID ownership.
      throw Error('inline image: content after BI cannot be read safely');
    }
    yield t;
  }
}

export function utf16(b) {
  if(b.length%2) return null;
  return Buffer.from(b).swap16().toString('utf16le');
}
export function pdfString(s) {
  if(typeof s==='string' && s.startsWith('u:')) return s.slice(2);
  const b=Buffer.isBuffer(s)?s:typeof s==='string' && s.startsWith('b:')?Buffer.from(s.slice(2),'hex'):null;
  if(!b) return null;
  if(b[0]===254 && b[1]===255) return utf16(b.subarray(2));
  if(b[0]===239 && b[1]===187 && b[2]===191) return b.subarray(3).toString('utf8');
  return b.every(x=>x<128)?b.toString('ascii'):null;
}

export function cmap(data) {
  const map=new Map(), sizes=new Set();
  const ts=[...tokens(data)];
  const add=(a,b)=>{
    if(!Buffer.isBuffer(a)||!Buffer.isBuffer(b)||a.length>4) return;
    const str=utf16(b);
    if(str!==null) { map.set(a.toString('hex'),str); sizes.add(a.length); }
  };
  for(let i=0;i<ts.length;i++) {
    const op=ts[i]?.word;
    if(op==='usecmap') throw Error('external CMap inheritance unsupported');
    if(op==='beginbfchar') for(i++;i<ts.length && ts[i]?.word!=='endbfchar';i+=2) add(ts[i],ts[i+1]);
    if(op==='beginbfrange') for(i++;i<ts.length && ts[i]?.word!=='endbfrange';i+=3) {
      const [a,z,b]=ts.slice(i,i+3);
      if(!Buffer.isBuffer(a)||!Buffer.isBuffer(z)||a.length!==z.length||a.length>4||!a.length) continue;
      const start=a.readUIntBE(0,a.length), end=z.readUIntBE(0,z.length);
      if(end-start>65535) throw Error('oversize CMap range');
      const key=Buffer.alloc(a.length), value=Array.isArray(b)?null:Buffer.isBuffer(b)?Buffer.from(b):null;
      for(let j=start;j<=end;j++) {
        key.writeUIntBE(j,0,key.length); add(key,value??b?.[j-start]);
        if(value) for(let k=value.length-1;k>=0;k--) if(++value[k]!==256) break;
      }
    }
  }
  const lengths=[...sizes].filter(Boolean).sort((a,b)=>b-a);
  return b=>{
    let text='';
    for(let i=0;i<b.length;) {
      const len=lengths.find(n=>map.has(b.subarray(i,i+n).toString('hex')) && i+n<=b.length);
      if(!len) return null;
      text+=map.get(b.subarray(i,i+len).toString('hex')); i+=len;
    }
    return text.includes('\uFFFD')?null:text;
  };
}
