import {tab} from './font-tables.mjs';
// Adobe Type 1 specification, Chapter 7. These fixed format transforms
// are what a conforming font reader uses to load an ordinary Type 1 font.
function decode(b,r,skip) {
  const out=Buffer.alloc(b.length);
  for(let i=0;i<b.length;i++){out[i]=b[i]^(r>>>8);r=((b[i]+r)*52845+22719)&65535;}
  return out.subarray(skip);
}
function readWidth(b,subrs,iv) {
  const stack=[];
  let budget=10000;
  const pop=()=>{if(!stack.length)throw Error('Type 1 width stack underflow');return stack.pop();};
  function run(src,depth) {
    if(!src||depth>32)throw Error('Unsupported Type 1 width subroutine');
    const b=iv<0?src:decode(src,4330,iv);
    for(let i=0;i<b.length;) {
      if(--budget<0)throw Error('Type 1 width instruction limit');
      const v=b.readUInt8(i++);
      if(v>=32&&v<=246)stack.push(v-139);
      else if(v>=247&&v<=250)stack.push((v-247)*256+b.readUInt8(i++)+108);
      else if(v>=251&&v<=254)stack.push(-(v-251)*256-b.readUInt8(i++)-108);
      else if(v===255){stack.push(b.readInt32BE(i));i+=4;}
      else if(v===13) {
        if(stack.length!==2)throw Error('Invalid Type 1 hsbw');
        return stack[1];
      }else if(v===10) {
        const w=run(subrs.get(pop()),depth+1);
        if(w!==undefined)return w;
      }else if(v===11)return undefined;
      else if(v===12){
        const x=b.readUInt8(i++);
        if(x===7){if(stack.length!==4)throw Error('Invalid Type 1 sbw');return stack[2];}
        if(x===12){const d=pop(),n=pop();stack.push(n/d);}
        else throw Error('Unsupported Type 1 escaped operator before width');
      }else throw Error('Unsupported Type 1 operation before width');
    }
  }
  const n=run(b,0);
  if(!Number.isFinite(n))throw Error('Type 1 width unavailable');
  return n;
}
function pfb(b) {
  const clear=[],coded=[];
  for(let i=0;i<b.length;){
    if(b.readUInt8(i++)!==128)throw Error('Invalid PFB segment');
    const t=b.readUInt8(i++);
    if(t===3)break;
    const len=b.readUInt32LE(i);i+=4;
    if(i+len>b.length)throw Error('Truncated PFB segment');
    if(t===1&&!coded.length)clear.push(b.subarray(i,i+len));
    if(t===2)coded.push(b.subarray(i,i+len));
    i+=len;
  }
  return [Buffer.concat(clear),Buffer.concat(coded)];
}
export function type1(b,length1,length2) {
  let clear,enc;
  if(b[0]===128)[clear,enc]=pfb(b);
  else {
    if(!Number.isInteger(length1)||!Number.isInteger(length2)||length1<0||length2<0||length1+length2>b.length)
      throw Error('Embedded Type 1 segment lengths unavailable');
    clear=b.subarray(0,length1);enc=b.subarray(length1,length1+length2);
  }
  if(enc.subarray(0,8).toString('latin1').match(/^[0-9a-f]{8}$/i)){
    const hex=enc.toString('latin1').replace(/[\x00\t\n\f\r ]/g,'');
    if(!/^(?:[\da-f]{2})+$/i.test(hex))throw Error('Invalid ASCII Type 1 segment');
    enc=Buffer.from(hex,'hex');
  }
  const inner=enc.length?decode(enc,55665,4):clear;
  const hdr=clear.toString('latin1').replace(/%[^\r\n]*/g,'');
  const matrix=hdr.match(/\/FontMatrix\s*[\[{]\s*([-+.\deE]+)/);
  const a=matrix?Number(matrix[1]):NaN;
  const encSource=hdr.match(/\/Encoding\s+([A-Za-z]+Encoding)\b/)?.[1];
  const encoding=encSource&&tab[encSource]?tab[encSource].slice():Array(256).fill(null);
  let declared=Boolean(encSource&&tab[encSource]);
  const encodingRegion=hdr.split('/Encoding')[1]?.split(/\b(?:def|eexec)\b/)[0]??'';
  for(const [,i,n] of encodingRegion.matchAll(/\bdup\s+(\d+)\s+\/([^\s/]+)\s+put\b/g)){
    if(+i<256)encoding[+i]=n;declared=true;
  }
  if(/\/Encoding\s+256\s+array\b/.test(hdr))declared=true;
  const s=inner.toString('latin1'), iv=Number(s.match(/\/lenIV\s+(-?\d+)\s+def\b/)?.[1]??4);
  if(!Number.isInteger(iv)||iv<-1||iv>255)throw Error('Invalid Type 1 lenIV');
  const at=s.search(/\/CharStrings\s+\d+\s+dict\b/);
  if(at<0)throw Error('Type 1 CharStrings dictionary unavailable');
  const dictHeader=/\/CharStrings\s+(\d+)\s+dict\b/g;dictHeader.lastIndex=at;
  const size=Number(dictHeader.exec(s)?.[1]);
  const subrs=new Map(), chars=new Map();
  function collect(re,start,end,map,max) {
    re.lastIndex=start;
    for(let m;map.size<max&&(m=re.exec(s))&&m.index<end;) {
      const pos=re.lastIndex, len=Number(m[2]);
      if(!Number.isSafeInteger(len)||pos+len>end)throw Error('Invalid Type 1 CharString length');
      map.set(map===subrs?Number(m[1]):m[1],inner.subarray(pos,pos+len));re.lastIndex+=len;
    }
  }
  const subStart=s.search(/\/Subrs\s+\d+\s+array\b/);
  if(subStart>=0&&subStart<at)collect(/\bdup\s+(\d+)\s+(\d+)\s+(?:RD|-\|)[\0\t\n\f\r ]/g,subStart,at,subrs,65536);
  collect(/\/([^\0\t\n\f\r <>\[\](){}/%]+)\s+(\d+)\s+(?:RD|-\|)[\0\t\n\f\r ]/g,
    dictHeader.lastIndex,s.length,chars,Math.min(size,65536));
  if(!chars.size)throw Error('Unsupported Type 1 CharString declarations');
  return {chars,encoding:declared?encoding:null,advance(name){
    if(!Number.isFinite(a))throw Error('Type 1 FontMatrix unavailable');
    return readWidth(chars.get(name),subrs,iv)*(a*1000);
  }};
}
