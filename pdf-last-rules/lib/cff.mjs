import {tab} from './font-tables.mjs';
function slice(b,start,end){
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||end>b.length)
    throw Error('Invalid CFF bounds');
  return b.subarray(start,end);
}
function index(b,p){
  const c=b.readUInt16BE(p);p+=2;
  if(!c)return [[],p];
  const s=b.readUInt8(p++);
  if(s<1||s>4)throw Error('Invalid CFF INDEX offSize');
  const base=p+(c+1)*s-1, out=[];let o=b.readUIntBE(p,s);
  if(o!==1)throw Error('Invalid CFF INDEX first offset');
  for(let i=1;i<=c;i++){
    const n=b.readUIntBE(p+i*s,s);out.push(slice(b,base+o,base+n));o=n;
  }
  return [out,base+o];
}
function number(b,i,kind) {
  const v=b.readUInt8(i++);
  if(v>=32&&v<=246)return [v-139,i];
  if(v>=247&&v<=250)return [(v-247)*256+b.readUInt8(i)+108,i+1];
  if(v>=251&&v<=254)return [-(v-251)*256-b.readUInt8(i)-108,i+1];
  if(v===28)return [b.readInt16BE(i),i+2];
  if(v===29&&kind==='dict')return [b.readInt32BE(i),i+4];
  if(v===255&&kind==='char')return [b.readInt32BE(i)/65536,i+4];
  if(v===30&&kind==='dict'){
    const map='0123456789.E♭※-!',arr=[];
    for(let n=0;n<64;n++){
      const byte=b.readUInt8(i++);
      for(const q of [byte>>4,byte&15]){
        if(q===15){const v=Number(arr.join('')); if(!Number.isFinite(v))throw Error('Invalid CFF real');return [v,i];}
        if(q===13)throw Error('Invalid CFF real nibble');
        arr.push(q===12?'E-':map[q]);
      }
    }
    throw Error('CFF real limit');
  }
  return null;
}
function readDict(b){
  const out=new Map(),stack=[];
  for(let i=0;i<b.length;){
    const r=number(b,i,'dict');
    if(r){stack.push(r[0]);i=r[1];}
    else {
      const byte=b[i++],key=byte===12?'12 '+b.readUInt8(i++):String(byte);
      out.set(key,stack.splice(0));
    }
  }
  return out;
}
const first=(d,k,df)=>d.get(k)?.[0]??df;
function charset(b,p,count,cid){
  if(!cid&&p<=2) {
    const t=[tab.cffISOAdobeStrings,tab.cffIExpertStrings,tab.cffExpertSubsetStrings][p];
    if(count>t.length)throw Error('CFF predefined charset too short');
    return t.slice(0,count);
  }
  const fmt=b.readUInt8(p++), values=[0];
  while(values.length<count){
    let c=b.readUInt16BE(p),n=0;p+=2;
    if(fmt===1)n=b.readUInt8(p++);
    else if(fmt===2){n=b.readUInt16BE(p);p+=2;}
    else if(fmt!==0)throw Error('Unknown CFF charset format');
    if(values.length+n+1>count||c+n>65535)throw Error('Invalid CFF charset range');
    for(let i=0;i<=n;i++)values.push(c++);
  }
  return values;
}
function encode(b,p,order,strings){
  if(p===0)return tab.StandardEncoding;
  if(p===1)return tab.ExpertEncoding;
  const ret=Array(256).fill(null),byte=b.readUInt8(p++),f=byte&127;
  const n=b.readUInt8(p++);let gid=1;
  for(let i=0;i<n;i++){
    const start=b.readUInt8(p++),len=f===1?b.readUInt8(p++):0;
    if(f>1||start+len>255||gid+len>=order.length)throw Error('Invalid CFF Encoding');
    for(let j=0;j<=len;j++)ret[start+j]=order[gid++];
  }
  if(byte&128){
    const ns=b.readUInt8(p++);
    for(let j=0;j<ns;j++){const c=b.readUInt8(p++);ret[c]=strings[b.readUInt16BE(p)];p+=2;}
  }
  return ret;
}
function fds(b,p,count,n) {
  const fmt=b.readUInt8(p++),out=[];
  if(fmt===0)for(let i=0;i<count;i++)out.push(b.readUInt8(p++));
  else if(fmt===3){
    const r=b.readUInt16BE(p);p+=2;
    for(let i=0;i<r;i++,p+=3){
      const a=b.readUInt16BE(p),f=b.readUInt8(p+2),end=b.readUInt16BE(p+3);
      if(a!==out.length||end<=a||end>count)throw Error('Invalid CFF FDSelect range');
      while(out.length<end)out.push(f);
    }
  }else throw Error('Unknown CFF FDSelect format');
  if(out.length!==count||out.some(x=>x>=n))throw Error('Invalid CFF FDSelect');
  return out;
}
const bias=n=>n<1240?107:n<33900?1131:32768;
function width(bytes,privateData,global){
  const {local,dflt,nom}=privateData, stack=[], mem=Array(32).fill(0);
  let budget=10000;
  const pop=()=>{if(!stack.length)throw Error('CFF width stack underflow');return stack.pop();};
  function run(b,depth){
    if(depth>32||!b)throw Error('CFF subroutine unavailable or too deeply nested');
    for(let i=0;i<b.length;){
      if(--budget<0)throw Error('CFF width instruction limit');
      const n=number(b,i,'char');
      if(n){stack.push(n[0]);i=n[1];if(stack.length>513)throw Error('CFF operand stack limit');continue;}
      const o=b[i++];
      if([1,3,18,23,19,20,4,21,22,14].includes(o)){
        const c=stack.length, has=[1,3,18,23,19,20].includes(o)?c%2===1:
          o===21?c>2:o===14?c===1||c===5:c>1;
        return has?nom+stack[0]:dflt;
      }
      if(o===10||o===29){
        const subs=o===10?local:global,j=pop();
        const r=run(subs[j+bias(subs.length)],depth+1);
        if(r!==undefined)return r;
      }else if(o===11)return undefined;
      else if(o===12){
        const op=b.readUInt8(i++);
        const binary={3:(a,b)=>a&&b?1:0,4:(a,b)=>a||b?1:0,10:(a,b)=>a+b,11:(a,b)=>a-b,
          12:(a,b)=>a/b,15:(a,b)=>a===b?1:0,24:(a,b)=>a*b};
        const unary={5:a=>a?0:1,9:Math.abs,14:a=>-a,26:Math.sqrt};
        if(binary[op]){const v=pop();stack.push(binary[op](pop(),v));}
        else if(unary[op])stack.push(unary[op](pop()));
        else if(op===18)pop();
        else if(op===20){const k=pop(),v=pop();if(k<0||k>=32)throw Error('Invalid CFF transient index');mem[k]=v;}
        else if(op===21){const k=pop();if(k<0||k>=32)throw Error('Invalid CFF transient index');stack.push(mem[k]);}
        else if(op===22){const t=pop(),s=pop(),v2=pop(),v1=pop();stack.push(s<=t?v1:v2);}
        else if(op===27){const v=pop();stack.push(v,v);}
        else if(op===28){const a=pop(),c=pop();stack.push(a,c);}
        else if(op===29){const j=Math.min(Math.max(0,pop()),stack.length-1);if(j<0)throw Error('CFF index underflow');stack.push(stack.at(-j-1));}
        else if(op===30){
          const j=pop(),n=pop();if(!Number.isInteger(n)||n<0||n>stack.length)throw Error('Invalid CFF roll');
          if(n){const k=((j%n)+n)%n,v=stack.splice(stack.length-n);stack.push(...v.slice(n-k),...v.slice(0,n-k));}
        }else throw Error('Unsupported CFF operation before width');
      }else throw Error('CFF drawing before width is initialized');
    }
  }
  const r=run(bytes,0);
  if(!Number.isFinite(r))throw Error('No determinate CFF glyph width');
  return r;
}
export function cff(b){
  if(b.readUInt8(0)!==1)throw Error('Only CFF version 1 CharStrings are supported');
  const [,n]=index(b,b.readUInt8(2)),[tops,t]=index(b,n),[custom,s]=index(b,t),[global]=index(b,s);
  if(tops.length!==1)throw Error('Ambiguous CFF font set');
  const top=readDict(tops[0]),cid=top.has('12 30'),[chars]=index(b,first(top,'17',-1)),count=chars.length;
  if(!count||first(top,'12 6',2)!==2)throw Error('Unsupported CFF CharstringType');
  if(top.has('12 20'))throw Error('Synthetic CFF base font unsupported');
  const strings=[...tab.cffStandardStrings,...custom.map(s=>s.toString('latin1'))];
  const rawOrder=charset(b,first(top,'15',0),count,cid);
  const order=cid?rawOrder:rawOrder.map(s=>typeof s==='string'?s:strings[s]);
  const lookup=new Map(order.map((k,i)=>[k,i]));
  const fd=cid?index(b,first(top,'12 36',-1))[0].map(readDict):[top];
  const select=cid?fds(b,first(top,'12 37',-1),count,fd.length):null;
  const priv=fd.map(f=>{
    const pr=f.get('18'),d=pr?readDict(slice(b,pr[1],pr[1]+pr[0])):new Map(),off=d.get('19')?.[0];
    const local=off===undefined?[]:index(b,pr[1]+off)[0];
    const outer=top.get('12 7')??[0.001,0,0,0.001];
    const inner=cid?f.get('12 7'):null;
    const scale=inner?outer[0]*inner[0]+outer[2]*inner[1]:outer[0];
    return {local,dflt:first(d,'20',0),nom:first(d,'21',0),scale};
  });
  return {count,cid,lookup,encoding:cid?null:encode(b,first(top,'16',0),order,strings),
    advance(gid){const p=priv[select?.[gid]??0];return width(chars[gid],p,global)*(p.scale*1000);}};
}
