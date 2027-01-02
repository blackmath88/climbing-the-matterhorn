// Small original programs; no corpus fonts or external data used by this writer.
const bin=(s)=>Buffer.from(s,'latin1');
const index=(...v)=>{
  if(!v.length)return Buffer.from([0,0]);
  let o=1;
  const positions=[1];
  for(const a of v){o+=a.length;positions.push(o);}
  if(o>255)throw Error('Test CFF index too large');
  return Buffer.concat([Buffer.from([0,v.length,1,...positions]),...v]);
};
const dictOffset=(n,op)=>{const b=Buffer.alloc(6);b[0]=29;b.writeUInt32BE(n,1);b[5]=op;return b;};
const num=n=>n>=-107&&n<=107?[n+139]:n>=108&&n<=1131?[247+Math.floor((n-108)/256),(n-108)%256]:
  n<=-108&&n>=-1131?[251+Math.floor((-n-108)/256),(-n-108)%256]:(()=>{throw Error('Test font number out of range');})();
export function tinyCff(width=500) {
  const header=Buffer.from([1,0,4,4]), names=index(bin('TestMica')), strings=index(), globals=index();
  const charset=Buffer.from([0,0,34]); // GID 1: SID 34, A.
  const char=(w)=>Buffer.from([...num(w),139,139,21,169,139,139,169,109,139,5,14]);
  const cs=index(char(400),char(width));
  const top=(chars,chset)=>index(Buffer.concat([dictOffset(chset,15),dictOffset(chars,17)]));
  const start=header.length+names.length+top(0,0).length+strings.length+globals.length;
  return Buffer.concat([header,names,top(start+charset.length,start),strings,globals,charset,cs]);
}
export function tinyCidCff(width=500) {
  const head=Buffer.from([1,0,4,4]), names=index(bin('TestMicaCID')), strings=index(bin('Adobe'),bin('Identity'));
  const globals=index(),charset=Buffer.from([0,0,7]),select=Buffer.from([0,0,0]);
  const char=w=>Buffer.from([...num(w),139,139,21,169,139,139,169,109,139,5,14]);
  const chars=index(char(400),char(width)),fd=index(bin(''));
  const twoByteOffset=(n,op)=>{
    const b=Buffer.alloc(7);
    b[0]=29;b.writeUInt32BE(n,1);b[5]=12;b[6]=op;return b;
  };
  const top=(c,ch,d,s)=>index(Buffer.concat([Buffer.from([...num(391),...num(392),139,12,30]),
    dictOffset(c,15),dictOffset(ch,17),twoByteOffset(d,36),twoByteOffset(s,37)]));
  const p=head.length+names.length+top(0,0,0,0).length+strings.length+globals.length;
  const ch=p+charset.length,d=ch+chars.length,s=d+fd.length;
  return Buffer.concat([head,names,top(p,ch,d,s),strings,globals,charset,chars,fd,select]);
}
function formatTransform(raw,r) {
  const out=Buffer.alloc(raw.length);
  for(let i=0;i<raw.length;i++){out[i]=raw[i]^(r>>>8);r=((out[i]+r)*52845+22719)&65535;}
  return out;
}
export function tinyType1(width=500) {
  const clear=bin('%!FontType1-1.0: TestMica 1.0\n11 dict begin\n/FontName /TestMica def\n/FontType 1 def\n/PaintType 0 def\n/FontMatrix [0.001 0 0 0.001 0 0] readonly def\n/FontBBox [0 0 100 100] def\n/Encoding StandardEncoding def\ncurrentdict end\ncurrentfile eexec\n');
  const begin=bin('ABCDdup /Private 8 dict dup begin\n/RD {string currentfile exch readstring pop} executeonly def\n/ND {noaccess def} executeonly def\n/lenIV -1 def\n/BlueValues [] def\n2 index /CharStrings 2 dict dup begin\n');
  const cs=(name,w)=>{
    const b=Buffer.from([139,...num(w),13,139,139,21,169,139,5,9,14]);
    return Buffer.concat([bin('/'+name+' '+b.length+' RD '),b,bin(' ND\n')]);
  };
  const end=bin('end readonly put\nend readonly put\ndup /FontName get exch definefont pop\nmark currentfile closefile\n');
  const encoded=formatTransform(Buffer.concat([begin,cs('.notdef',400),cs('A',width),end]),55665);
  const tail=bin('\n'+'0'.repeat(512)+'\ncleartomark\n');
  return {bytes:Buffer.concat([clear,encoded,tail]),length1:clear.length,length2:encoded.length,length3:tail.length};
}
export function tinySfnt(units=2048,advance=1024){
  const head=Buffer.alloc(54),hhea=Buffer.alloc(36),hmtx=Buffer.alloc(8),maxp=Buffer.alloc(32);
  head.writeUInt32BE(0x00010000,0);head.writeUInt32BE(0x5f0f3cf5,12);head.writeUInt16BE(units,18);
  head.writeInt16BE(300,40);head.writeInt16BE(400,42);head.writeUInt16BE(8,46);head.writeInt16BE(2,48);
  hhea.writeUInt32BE(0x00010000,0);hhea.writeInt16BE(750,4);hhea.writeInt16BE(-250,6);
  hhea.writeUInt16BE(advance,10);hhea.writeInt16BE(300,14);hhea.writeInt16BE(300,16);
  hhea.writeInt16BE(1,18);hhea.writeUInt16BE(2,34);
  hmtx.writeUInt16BE(Math.min(advance,units),0);hmtx.writeUInt16BE(advance,4);
  maxp.writeUInt32BE(0x00010000,0);maxp.writeUInt16BE(2,4);maxp.writeUInt16BE(3,6);
  maxp.writeUInt16BE(1,8);maxp.writeUInt16BE(1,14);
  const cmap=Buffer.alloc(12+24);
  cmap.writeUInt16BE(1,2);cmap.writeUInt16BE(3,4);cmap.writeUInt16BE(1,6);cmap.writeUInt32BE(12,8);
  cmap.writeUInt16BE(6,12);cmap.writeUInt16BE(24,14);cmap.writeUInt16BE(65,18);cmap.writeUInt16BE(1,20);cmap.writeUInt16BE(1,22);
  const post=Buffer.alloc(32);post.writeUInt32BE(0x00030000,0);
  const glyf=Buffer.alloc(30),loca=Buffer.from([0,0,0,0,0,15]);
  glyf.writeInt16BE(1,0);glyf.writeInt16BE(300,6);glyf.writeInt16BE(400,8);glyf.writeUInt16BE(2,10);
  glyf.fill(1,14,17);glyf.writeInt16BE(300,19);glyf.writeInt16BE(-300,21);glyf.writeInt16BE(400,27);
  const names=[[1,'TestMica'],[2,'Regular'],[4,'TestMica Regular'],[6,'TestMica']];
  const nameHeader=Buffer.alloc(6+12*names.length),nameBytes=[];
  nameHeader.writeUInt16BE(names.length,2);nameHeader.writeUInt16BE(nameHeader.length,4);
  let nameOff=0;
  for(const [i,[id,s]] of names.entries()){
    const p=6+12*i,v=Buffer.from(s,'utf16le').swap16();
    for(const [j,n] of [3,1,0x409,id,v.length,nameOff].entries())nameHeader.writeUInt16BE(n,p+2*j);
    nameBytes.push(v);nameOff+=v.length;
  }
  const name=Buffer.concat([nameHeader,...nameBytes]);
  const os=Buffer.alloc(78);
  os.writeInt16BE(advance,2);os.writeUInt16BE(400,4);os.writeUInt16BE(5,6);
  os.write('NONE',58,'ascii');os.writeUInt16BE(0x40,62);os.writeUInt16BE(65,64);os.writeUInt16BE(65,66);
  os.writeInt16BE(750,68);os.writeInt16BE(-250,70);os.writeUInt16BE(750,74);os.writeUInt16BE(250,76);
  const tables={'OS/2':os,cmap,glyf,head,hhea,hmtx,loca,maxp,name,post};
  const tags=Object.keys(tables).sort(),dir=Buffer.alloc(12+16*tags.length);
  dir.writeUInt32BE(65536,0);dir.writeUInt16BE(tags.length,4);dir.writeUInt16BE(128,6);dir.writeUInt16BE(3,8);
  dir.writeUInt16BE(16*tags.length-128,10);
  function sum(b){let v=0;for(let i=0;i<b.length;i+=4)v=(v+b.readUInt32BE(i))>>>0;return v;}
  let off=dir.length, headOff=0;
  const chunks=[dir];
  for(const [i,t] of tags.entries()){
    const b=tables[t],pad=Buffer.alloc(Math.ceil(b.length/4)*4);b.copy(pad);
    const p=12+16*i;
    dir.write(t,p,'ascii');dir.writeUInt32BE(sum(pad),p+4);dir.writeUInt32BE(off,p+8);dir.writeUInt32BE(b.length,p+12);
    if(t==='head')headOff=off;
    chunks.push(pad);off+=pad.length;
  }
  const out=Buffer.concat(chunks);out.writeUInt32BE((0xb1b0afba-sum(out))>>>0,headOff+8);return out;
}
