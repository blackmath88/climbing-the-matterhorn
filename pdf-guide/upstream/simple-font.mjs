import {tab,unicode as glyphCode} from '../../pdf-last-rules/lib/font-tables.mjs';

const standard=/^\/(?:Times-(?:Roman|Bold|Italic|BoldItalic)|(?:Helvetica|Courier)(?:-Bold|-Oblique|-BoldOblique)?|Symbol|ZapfDingbats)$/;
function glyphText(n) {
  const name=n?.split('.')[0];
  if(!name)return null;
  const pieces=name.split('_');
  if(pieces.length>24)return null;
  const out=[];
  for(const piece of pieces) {
    const seq=/^uni(?:[0-9a-f]{4})+$/i.test(piece)?piece.slice(3).match(/.{4}/g).map(s=>parseInt(s,16)):
      [glyphCode(piece)];
    if(seq.some(c=>c==null||c<1||c>0x10ffff||c>=0xd800&&c<=0xdfff||[0xfffd,0xfffe,0xffff].includes(c)))return null;
    out.push(String.fromCodePoint(...seq));
  }
  return out.join('');
}
export function simpleFontDecoder(font,encoding,get) {
  const base=font['/BaseFont'];
  const standardEncoding=standard.test(base)?base==='/Symbol'?'SymbolSetEncoding':
    base==='/ZapfDingbats'?'ZapfDingbatsEncoding':'StandardEncoding':null;
  const explicit=(typeof encoding==='string'?encoding:get(encoding?.['/BaseEncoding']))?.slice(1);
  const name=explicit??standardEncoding;
  const table=(Array.isArray(tab[name])&&/Encoding$/.test(name)?tab[name]:[]).slice();
  const differences=get(encoding?.['/Differences']);
  if(Array.isArray(differences)) {
    let c=-1;
    for(const i of differences) {
      const v=get(i);
      if(Number.isInteger(v))c=v;
      else if(c>=0&&c<=255&&typeof v==='string'&&v.startsWith('/'))table[c++]=v.slice(1);
      else c=-1;
    }
  }
  if(!table.length)return null;
  const texts=table.map(glyphText);
  return bytes=>Array.from(bytes,code=>{
    const text=texts[code];
    return {code,text:text??'[nicht lesbar]',unreadable:text==null};
  });
}
