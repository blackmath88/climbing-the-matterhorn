// UA1 §5: Catalog XMP must identify PDF/UA part 1 in the identification schema.
// Inspect the RDF document subject, including property attributes and qualified rdf:value.
// Abstains on unparseable XMP, DTDs or ambiguous document subjects.
import { xml } from '../lib/xml.mjs';
import { nonnull } from '../lib/pdf.mjs';
const UA = 'http://www.aiim.org/pdfua/ns/id/';
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const attr = (n,u,l) => n.attrs.find(a => a.uri === u && a.local === l)?.value;
const rdfNode=(n,l)=>n.uri===RDF&&n.local===l;
function value(el) {
  if(attr(el,RDF,'resource')!==undefined)return null; // RDF URI, not an XMP Integer literal.
  if(!el.children.length && attr(el,RDF,'parseType')===undefined)return el.text;
  const container=el.children.length===1&&rdfNode(el.children[0],'Description')?el.children[0]:el;
  const direct=attr(container,RDF,'value'), kids=container.children.filter(n=>rdfNode(n,'value'));
  if(direct!==undefined&&kids.length===0)return direct;
  if(direct===undefined&&kids.length===1&&!kids[0].children.length&&attr(kids[0],RDF,'resource')===undefined)
    return kids[0].text;
  return null;
}
export default function (pdf,flag,abstain) {
  const raw = pdf.catalog['/Metadata'];
  if (!nonnull(pdf.val(raw))) {
    flag(pdf.rawCatalog, null, 'No Catalog Metadata stream carrying a PDF/UA part 1 identifier');
    return;
  }
  const root = xml(pdf.stream(raw));
  const graphs = root.uri === RDF && root.local === 'RDF' ? [root] :
    root.children.filter(el => el.uri === RDF && el.local === 'RDF');
  const values = [];
  const nodes=graphs.flatMap(g=>g.children).filter(n=>attr(n,RDF,'nodeID')===undefined&&attr(n,RDF,'ID')===undefined);
  const uris=new Set(nodes.map(n=>attr(n,RDF,'about')).filter(Boolean));
  if(uris.size>1) {abstain('XMP describes multiple incompatible document subjects');return;}
  for (const n of nodes) {
    const a = attr(n,UA,'part');
    if (a !== undefined) values.push(a);
    for (const el of n.children) if (el.uri === UA && el.local === 'part') {
      values.push(value(el));
    }
  }
  if (values.length !== 1 || values[0]===null || !/^\+?0*1$/.test(values[0].trim()))
    flag(raw, null, 'Catalog XMP lacks an unambiguous PDF/UA part 1 identifier');
}
