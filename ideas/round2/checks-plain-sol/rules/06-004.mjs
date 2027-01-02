import {hit,one,lower,words} from './helpers.mjs';
const generic=/^(?:untitled(?: document)?|document sans titre|sans titre|ohne titel|unbenannt(?:es dokument)?|mitteilung|notice|document|avis)$/iu;
function entity(s){return s.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi,x=>{
  const k=x.slice(1,-1);
  if(k[0]==='#') { const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):'';}
  return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"})[k]??x;
});}
export default function rule(d){
  const x=d.titleSource();
  if(!x||x.xml.length>2000000||/<!DOCTYPE|<!ENTITY|<!--|<!\[CDATA\[/i.test(x.xml))return [];
  // A deliberately limited XMP extractor: only explicit Dublin Core and RDF namespace bindings.
  const dc=[...x.xml.matchAll(/\bxmlns:([\w.-]+)\s*=\s*['"]http:\/\/purl\.org\/dc\/elements\/1\.1\/['"]/g)].map(m=>m[1]);
  const rdf=[...x.xml.matchAll(/\bxmlns:([\w.-]+)\s*=\s*['"]http:\/\/www\.w3\.org\/1999\/02\/22-rdf-syntax-ns#['"]/g)].map(m=>m[1]);
  if(new Set(dc).size!==1||new Set(rdf).size!==1)return [];
  const esc=s=>s.replace(/[.]/g,'\\.');
  const t=esc(dc[0])+':title', li=esc(rdf[0])+':li', a=esc(rdf[0])+':Alt';
  const ts=[...x.xml.matchAll(new RegExp('<'+t+'\\s*>\\s*<'+a+'\\s*>([\\s\\S]*?)</'+a+'>\\s*</'+t+'>','g'))];
  if(ts.length!==1)return [];
  const lis=[...ts[0][1].matchAll(new RegExp('<'+li+'\\s+xml:lang\\s*=\\s*([\\x22\\x27])([^\\x22\\x27]+)\\1\\s*>([^<]+)</'+li+'>','g'))];
  if(lis.length!==1||lis[0][2]!=='x-default')return [];
  const title=lower(entity(lis[0][3]));
  if(!generic.test(title)) return [];
  const heads=d.nodes.filter(n=>n.role==='/H1');
  const h=heads.length===1&&heads[0].page===1?one(heads[0]):null;
  if(!h||words(h.text).length<3||lower(h.text).includes(title))return [];
  if(!d.pages[0].marks.some(m=>m.node?.role==='/P'&&m.events.some(e=>e.kind==='text'&&words(e.text).length>=6&&e.y<h.y)))return [];
  return [hit({object:x.object,page:null},'XMP dc:title is the generic value “'+entity(lis[0][3]).trim()+'”, while the unique first-page heading identifies a specific subject: “'+h.text+'”.')];
}
