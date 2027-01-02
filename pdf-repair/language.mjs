import {isDeepStrictEqual} from 'node:util';
import {xml} from '../pdf-last-rules/lib/xml.mjs';
import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {fail} from './pdf.mjs';

const DC='http://purl.org/dc/elements/1.1/';
const RDF='http://www.w3.org/1999/02/22-rdf-syntax-ns#';
export function languageCode(value) {
  if(typeof value!=='string'||value.length>60||!/^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i.test(value))return null;
  try{return Intl.getCanonicalLocales(value)[0]??null;}catch{return null;}
}
export const readString=(d,x)=>pdfString(d.c.get(x));
export function effectiveLang(d,n){
  for(let p=n;p;p=p.parent)if(p.dict['/Lang']!==undefined)return readString(d,p.dict['/Lang']);
  return readString(d,d.c.catalog['/Lang']);
}
function languages(root) {
  const found=[];
  function walk(n,p) {
    if(n.attrs.some(a=>a.uri===DC&&a.local==='language'))throw Error('Attribut statt Sprache');
    if(n.uri===DC&&n.local==='language'){
      const [bag]=n.children, [li]=bag?.children??[];
      if(p?.uri!==RDF||p.local!=='Description'||p.attrs.find(a=>a.uri===RDF&&a.local==='about')?.value!==''||
         n.attrs.length||n.children.length!==1||bag?.uri!==RDF||bag.local!=='Bag'||bag.attrs.length||
         bag.children.length!==1||li.uri!==RDF||li.local!=='li'||li.attrs.length||li.children.length)
        throw Error('Kein eindeutiger Spracheintrag');
      found.push({n,bag,li});
    }
    for(const c of n.children)walk(c,n);
  }
  walk(root,null);
  if(found.length>1)throw Error('Mehrere Spracheinträge');
  return found[0];
}
function esc(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
export function languageMetadata(d,raw=d.raw){
  const id=d.c.catalog['/Metadata'];
  if(id===undefined)return {};
  const stream=raw['obj:'+id]?.stream;
  if(stream?.dict?.['/Type']!=='/Metadata'||stream.dict['/Subtype']!=='/XML'||stream.dict['/Filter']||
     !stream.data||stream.data.length>2_000_000)return null;
  try{
    const bytes=Buffer.from(stream.data,'base64');
    const source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
    if(/<\?xpacket\s+end\s*=\s*['"]r['"]/.test(source))return null;
    const root=xml(bytes), c=languages(root);
    if(!c)return {};
    const n=esc(c.n.qname), b=esc(c.bag.qname), l=esc(c.li.qname);
    const matches=[...source.matchAll(new RegExp('(<'+n+'>\\s*<'+b+'>\\s*<'+l+'>)([a-zA-Z0-9-]*)(</'+l+'>\\s*</'+b+'>\\s*</'+n+'>)','g'))];
    if(matches.length!==1||matches[0][2]!==c.li.text)return null;
    const m=matches[0], start=m.index+m[1].length;
    return {id,source,start,end:start+m[2].length,value:c.li.text,root,node:c.li};
  }catch{return null;}
}
export function writeLanguage(d,raw,e,value,obj) {
  const lang=languageCode(value);
  if(!lang)fail('Bitte geben Sie einen gültigen Sprachcode ein, zum Beispiel de-CH, fr-CH, it-CH oder en-GB.');
  obj['/Lang']='u:'+lang;
  if(e.metadata){
    const slot=languageMetadata(d,raw);
    if(!slot||slot.id!==e.metadata)fail('Die Sprache in den Dokumentangaben lässt sich nicht getrennt ändern.');
    const bytes=Buffer.from(slot.source.slice(0,slot.start)+lang+slot.source.slice(slot.end),'utf8');
    const updated=xml(bytes);
    const loc=languages(updated);
    if(loc?.li.text!==lang)fail('Der Sprachcode konnte in den Dokumentangaben nicht gespeichert werden.');
    loc.li.text=slot.node.text;
    if(!isDeepStrictEqual(slot.root,updated))fail('Ausser der Sprache würden weitere Dokumentangaben geändert.');
    raw['obj:'+slot.id].stream.data=bytes.toString('base64');
  }
}
