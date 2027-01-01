import {ancestors,hit,one,simple,textEvents,words,heading,lower} from './helpers.mjs';
const vocab={
  en:new Set('the this that there these those with from have been will must before after when your they their please until into once bring follow through and are was for you'.split(' ')),
  fr:new Set('la les des une dans avec pour avant après vous votre cette sont être mais entre plus jusqu depuis ceux veuillez prendre qui pendant chaque sur et du par puis au'.split(' ')),
  de:new Set('die das den dem der eine einer einem einen und oder mit zum zur beim aus für nach auch nicht ihre ihren bleibt werden können sollen bitte bevor danach bis ist'.split(' '))
};
const labels={
  en:/^(?:instructions?|information|directions?) in english$/iu,
  fr:/^(?:instructions?|consignes?|informations?) en français$/iu,
  de:/^(?:anweisungen|hinweise|informationen) auf deutsch$/iu
};
export default function rule(d){
  const out=[];
  for(const n of d.nodes) {
    if(n.role!=='/P'||!simple(n))continue;
    const m=n.marks[0], p=d.pages[n.page-1];
    const es=textEvents(n);
    const inherited=m.lang||[...ancestors(n)].find(x=>x.ownLang)?.ownLang||p.lang;
    const declared=new Set(es.map(e=>lower(e.lang||inherited).split('-')[0]));
    if(declared.size!==1)continue;
    const [lang]=declared;
    if(!Object.hasOwn(vocab,lang)) continue;
    const w=words(es.map(x=>x.text).join(' '));
    if(w.length<11) continue;
    const scores=Object.fromEntries(Object.entries(vocab).map(([k,v])=>[k,new Set(w.filter(s=>v.has(s))).size]));
    const other=Object.keys(vocab).find(k=>k!==lang&&scores[k]>=4&&scores[k]>=2+Math.max(...Object.keys(vocab).filter(j=>j!==k).map(j=>scores[j])));
    if(!other)continue;
    const ss=n.parent?.children??[], prev=ss[ss.indexOf(n)-1], lead=one(prev);
    const labelled=heading(prev)&&prev.page===n.page&&lead&&labels[other].test(lead.text.trim())&&
      Math.abs(lead.x-es[0].x)<5&&lead.y>es[0].y;
    if(!labelled && (w.length<25||scores[other]<7||scores[lang]>1)) continue;
    out.push(hit(n,'The passage is declared '+lang+', but its '+(labelled?'explicit heading and ':'')+'function words identify '+other+'.'));
  }
  return out;
}
