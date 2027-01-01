import {tab} from './font-tables.mjs';
function range(b,off,len) {
  if(!Number.isSafeInteger(off)||!Number.isSafeInteger(len)||off<0||len<0||off+len>b.length)
    throw Error('Truncated or invalid sfnt table');
  return b.subarray(off,off+len);
}
function cmapLookup(t,x) {
  if(!Number.isInteger(x)||x<0)return 0;
  const u=i=>t.readUInt16BE(i), U=i=>t.readUInt32BE(i), f=u(0);
  if(f===0)return x<256?(t[6+x]??0):0;
  if(f===6) return x>=u(6)&&x<u(6)+u(8)?u(10+2*(x-u(6))):0;
  if(f===10)return x>=U(12)&&x<U(12)+U(16)?u(20+2*(x-U(12))):0;
  if(f===2&&x<=65535) {
    const low=x&255, high=x>>>8, idx=u(6+2*(high||low));
    if((!high&&idx!==0)||(high&&idx===0))return 0;
    const pos=518+idx, first=u(pos), count=u(pos+2), delta=u(pos+4), off=u(pos+6);
    if(low<first||low>=first+count||off===0)return 0;
    const gid=u(pos+6+off+2*(low-first));return gid?(gid+delta)&65535:0;
  }
  if(f===4&&x<=65535){
    const n=u(6)/2, end=14, start=16+2*n, delta=start+2*n, offset=delta+2*n;
    let lo=0,hi=n;
    while(lo<hi){const m=(lo+hi)>>>1;if(u(end+2*m)<x)lo=m+1;else hi=m;}
    if(lo>=n||x<u(start+2*lo))return 0;
    const p=offset+2*lo, o=u(p), d=u(delta+2*lo);
    if(!o)return (x+d)&65535;
    const g=u(p+o+2*(x-u(start+2*lo)));
    return g?(g+d)&65535:0;
  }
  if(f===8||f===12||f===13) {
    const off=f===8?8208:16, n=U(off-4);
    if(f===8 && x>65535){const cp=x-0x10000;x=((0xd800+(cp>>>10))*65536)+(0xdc00+(cp&1023));}
    let a=0,b=n;
    while(a<b){
      const m=Math.floor((a+b)/2), p=off+12*m, lo=U(p), hi=U(p+4);
      if(x<lo)b=m;else if(x>hi)a=m+1;
      else return U(p+8)+(f===13?0:x-lo);
    }
    return 0;
  }
  throw Error('Unsupported sfnt cmap format '+f);
}
export function sfnt(b) {
  const t=new Map(), magic=b.subarray(0,4).toString('latin1');
  if(!['\0\x01\0\0','OTTO','true'].includes(magic))throw Error('Unsupported sfnt signature');
  const n=b.readUInt16BE(4);
  for(let i=0;i<n;i++){
    const off=12+16*i;
    t.set(b.toString('latin1',off,off+4),range(b,b.readUInt32BE(off+8),b.readUInt32BE(off+12)));
  }
  const maxp=t.get('maxp'),head=t.get('head'),hhea=t.get('hhea'),hmtx=t.get('hmtx'),
    vhea=t.get('vhea'),vmtx=t.get('vmtx');
  if(!maxp||!head||!hhea||!hmtx)throw Error('Required sfnt metric table missing');
  const count=maxp.readUInt16BE(4), units=head.readUInt16BE(18), hm=hhea.readUInt16BE(34);
  if(!count||!units||!hm||hm>count)throw Error('Invalid sfnt metrics header');
  const cmap=t.get('cmap'), maps=[];
  if(cmap)for(let i=0;i<cmap.readUInt16BE(2);i++){
    const p=4+i*8, off=cmap.readUInt32BE(p+4),f=cmap.readUInt16BE(off);
    if(f===14)continue;
    const len=f>=8?cmap.readUInt32BE(off+4):cmap.readUInt16BE(off+2);
    const view=range(cmap,off,len);
    maps.push({platform:cmap.readUInt16BE(p),encoding:cmap.readUInt16BE(p+2),
      get:x=>{const gid=cmapLookup(view,x);return gid<count?gid:0;}});
  }
  const post=t.get('post'), names=new Map();
  if(post) {
    const fmt=post.readUInt32BE(0);
    if(fmt===0x10000)for(let i=0;i<Math.min(count,258);i++)names.set(tab.standardGlyphOrder[i],i);
    if(fmt===0x20000) {
      const c=post.readUInt16BE(32), ix=[];
      let end=34+2*c, max=257;
      for(let i=0;i<c;i++){const j=post.readUInt16BE(34+2*i);ix.push(j);max=Math.max(j,max);}
      const added=[];
      for(let i=258;i<=max;i++){const l=post.readUInt8(end++);added.push(range(post,end,l).toString('latin1'));end+=l;}
      for(let i=0;i<Math.min(c,count);i++) {
        const k=ix[i],name=k<258?tab.standardGlyphOrder[k]:added[k-258]; if(name)names.set(name,i);
      }
    }
    if(fmt===0x28000)for(let i=0;i<count;i++){
      const s=tab.standardGlyphOrder[i+post.readInt8(32+i)];if(s)names.set(s,i);
    }
  }
  return {count, maps,names,cff:t.get('CFF '), cff2:t.get('CFF2'),
    advance(gid){return hmtx.readUInt16BE(4*Math.min(gid,hm-1))*1000/units;},
    advanceRatio(gid){return [hmtx.readUInt16BE(4*Math.min(gid,hm-1))*1000,units];},
    vertical(gid) {
      if(!vhea||!vmtx)return null;
      const n=vhea.readUInt16BE(34);if(!n||n>count)throw Error('Invalid sfnt vertical metrics');
      return -vmtx.readUInt16BE(4*Math.min(gid,n-1))*1000/units;
    }};
}
