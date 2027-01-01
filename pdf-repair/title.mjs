import {isDeepStrictEqual} from 'node:util';
import {xml} from '../pdf-last-rules/lib/xml.mjs';
import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {dict, ref, fail} from './pdf.mjs';

const DC='http://purl.org/dc/elements/1.1/';
const RDF='http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const XML='http://www.w3.org/XML/1998/namespace';
const is=(n,uri,local)=>n?.uri===uri&&n.local===local;
function shape(bytes) {
  const root=xml(bytes), unique=[];
  function visit(n,parent) {
    if(is(n,DC,'title'))unique.push([n,parent]);
    if(n.attrs.some(a=>is(a,DC,'title')))throw Error('Attribut statt Titel');
    n.children.forEach(ch=>visit(ch,n));
  }
  visit(root,null);
  if(unique.length!==1)throw Error('Kein eindeutiger Titel');
  const [[node,parent]]=unique;
  const [alt]=node.children;
  const named=alt?.children.filter(li=>is(li,RDF,'li')&&li.attrs.some(a=>is(a,XML,'lang')))??[];
  // Viele Programme schreiben statt x-default die Sprache. Eindeutig ist das nur bei einem einzigen Eintrag.
  const defaultItems=alt?.children.length===1?named:named.filter(li=>li.attrs.some(a=>is(a,XML,'lang')&&a.value==='x-default'));
  const [item]=defaultItems;
  if(!is(parent,RDF,'Description')||parent.attrs.find(a=>is(a,RDF,'about'))?.value!==''||
     node.children.length!==1||!is(alt,RDF,'Alt')||defaultItems.length!==1||item.children.length)
    throw Error('Kein einfacher Haupttitel');
  return {root,item,node,alt};
}
const escapeRegex=x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const escapeXML=x=>x.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
export const looksLikePlaceholder = s => /^(?:mitteilung|untitled(?: document)?|unbenannt(?:es dokument)?|dokument ohne titel|documento senza titolo|document sans titre)$/iu.test(s.trim()) ||
  /\.(?:indd|idml|docx?|odt|pptx?|pdf)$/iu.test(s.trim());

export function titleSlot(d) {
  const id=d.c.catalog['/Metadata'], stream=d.raw['obj:'+id]?.stream;
  const info=d.raw.trailer.value['/Info'], infoObj=d.raw['obj:'+info]?.value;
  if(!ref(id)||stream?.dict?.['/Type']!=='/Metadata'||stream.dict['/Subtype']!=='/XML'||
     stream.dict['/Filter']||!stream.data||stream.data.length>2_000_000) return null;
  const bytes=Buffer.from(stream.data,'base64');
  try {
    const source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
    if(/<\?xpacket\s+end\s*=\s*['"]r['"]/.test(source))return null;
    const {item,node,alt}=shape(bytes);
    const n=escapeRegex(node.qname), a=escapeRegex(alt.qname), t=escapeRegex(item.qname);
    // Narrow textual slot, confirmed by a full namespace-aware before/after parse.
    const lang=escapeRegex(item.attrs.find(x=>is(x,XML,'lang')).value);
    const needle=new RegExp('(<'+n+'>\\s*<'+a+'>\\s*<'+t+'\\s+xml:lang=(?:"'+lang+'"|\''+lang+'\')\\s*>)([^<>]*)(</'+t+'\\s*>)','gu');
    const matches=[...source.matchAll(needle)];
    if(matches.length!==1)return null;
    const m=matches[0], start=m.index+m[1].length;
    return {id,info:ref(info)&&dict(infoObj)&&pdfString(d.c.get(infoObj['/Title']))===item.text?info:null,
      source,title:item.text,start,end:start+m[2].length};
  } catch {return null;}
}
export function setTitle(raw,d,value) {
  const slot=titleSlot(d);
  if(!slot||looksLikePlaceholder(value)||value===slot.title.trim())
    fail('Bitte einen neuen, aussagekräftigen Titel statt eines Platzhalters eingeben.');
  const source=slot.source.slice(0,slot.start)+escapeXML(value)+slot.source.slice(slot.end);
  const bytes=Buffer.from(source,'utf8');
  const a=shape(Buffer.from(slot.source,'utf8')), b=shape(bytes);
  if(b.item.text!==value)fail('Der Titel konnte nicht eindeutig gespeichert werden.');
  b.item.text=a.item.text;
  if(!isDeepStrictEqual(a.root,b.root))fail('Ausser dem Titel würden weitere Angaben geändert.');
  raw['obj:'+slot.id].stream.data=bytes.toString('base64');
  if(slot.info)raw['obj:'+slot.info].value['/Title']='u:'+value;
}
