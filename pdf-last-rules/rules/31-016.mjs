// UA1:7.21.5-1: embedded fonts used for rendering must agree within one thousandth of text space.
// Compare resolvable rendered glyph advances and explicit width entries of those fonts.
// Abstains for unsupported encodings, font data, or unavailable applicable metrics.
import { fontUses } from '../lib/font-use.mjs';
import { model,hasEmbeddedFont } from '../lib/glyphs.mjs';
function decimal(v){
  const [whole,e='0']=v.toString().split('e'), dot=whole.indexOf('.');
  const power=+e-(dot<0?0:whole.length-dot-1), n=BigInt(whole.replace('.',''));
  return power<0?[n,10n**BigInt(-power)]:[n*10n**BigInt(power),1n];
}
function tooFar(pdfWidth,fontWidth,scale,ratio){
  const [a,b]=decimal(pdfWidth),[c,d]=ratio?ratio.map(BigInt):decimal(fontWidth),[x,y]=decimal(scale);
  const distance=a*d-c*b;
  return (distance<0n?-distance:distance)*x>b*d*y;
}
// PDF 1.7 Annex D: WinAnsiEncoding shows a bullet for its unused codes, and a second
// space and hyphen at 160 and 173. Their width entry
// says nothing unless the code is really shown, so only shown text is judged for them.
const spare=new Map([...[127,129,141,143,144,157].map(c=>[c,'bullet']),[160,'space'],[173,'hyphen']]);
export default function(pdf,flag,abstain){
  const done=new Map(), first=new Set();
  for(const u of fontUses(pdf,abstain))if(u.render){
    try {
      if(!hasEmbeddedFont(pdf,u.font))continue;
      const m=model(pdf,u.font);
      if(!m.embedded)continue;
      const w=m.w();
      if(!done.has(u.font))done.set(u.font,new Set());
      const seen=done.get(u.font);
      function compare(entry,listed=false) {
        const k=m.type0?entry.cid:entry.value;
        if(seen.has(k))return;
        const g=m.resolve(entry);
        if(listed&&!m.type0&&spare.has(entry.value)&&g.label?.includes('(/'+spare.get(entry.value)+')'))return;
        seen.add(k);
        if(g.notdef)return; // Missing glyph selection is 31-030 / 31-011, not evidence of differing widths.
        const pdfWidth=w.h(m.type0?g.cid:g.code), fontWidth=g.advance();
        const scale=g.scale===undefined?1:g.scale;
        if(![pdfWidth,fontWidth,scale].every(Number.isFinite))throw Error('Glyph horizontal advance is unavailable');
        if(tooFar(pdfWidth,fontWidth,scale,g.ratio?.()))
          flag(u.raw,u.page,g.label+': PDF horizontal advance '+pdfWidth+' differs from font advance '+fontWidth);
      }
      for(const entry of m.decode(u.bytes))try{compare(entry);}catch(e){abstain(e.message);}
      if(!first.has(u.font)){
        first.add(u.font);
        for(const code of w.explicit??[])try{compare({value:code},true);}catch(e){abstain(e.message);}
        if(m.type0)for(const cid of w.cids())try{compare({cid,value:cid,alternate:null});}catch(e){abstain(e.message);}
      }
    }catch(e){abstain(e.message);}
  }
}
