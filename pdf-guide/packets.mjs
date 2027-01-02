import {createHash} from 'node:crypto';
import {mkdirSync, writeFileSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {questions,legacyQuestions,instructions} from './questions.mjs';
import {outline} from './outline.mjs';
import {selectQuestions} from './question-filter.mjs';

export const json = x => JSON.stringify(x,null,2)+'\n';
const digest = x => createHash('sha256').update(x).digest('hex');
export function makePackets(doc, images, fileBytes='') {
  const fileId=digest(fileBytes);
  return doc.pages.map((p,i)=>{
    const anchors={};
    let serial=0;
    function anchor(node, quotes, owner) {
      const clean=quotes.flatMap(v=>typeof v==='string'&&v.trim()?[v]:[]);
      if(!clean.length) return null;
      const id='a'+(++serial);
      anchors[id]={quotes:[...new Set(clean)],box:node.box??null,object:owner??node.id??null};
      return id;
    }
    const project=(n,owner=null)=>({
      ...n,anchor:anchor(n,[n.text,n.actualText,n.role,n.originalRole,n.language,
        ...Object.values(n.attributes??{}).filter(v=>typeof v==='string')],owner),
      ...(n.items?{items:n.items.map(x=>project(x,n.kind==='tag'&&x.kind!=='tag'?n.id:null))}:{}),
    });
    const content={
      version:1,page:p.number,image:{name:'page.jpg',mime:'image/jpeg',sha256:digest(images[i])},
      title:doc.title,titleAnchor:anchor({},[doc.title]),language:p.language,roleMap:doc.roleMap,
      neighbouringHeadings:{previous:doc.pages[i-1]?.headings??[],next:doc.pages[i+1]?.headings??[]},
      questions:legacyQuestions,tree:p.tree.map(n=>project(n)),artifacts:p.artifacts.map(n=>project(n)),
      unmarked:p.unmarked.map(n=>project(n)),annotations:p.annotations.map(n=>project(n)),anchors,
    };
    // Die Kennung hängt an der PDF-Datei und dem Seiteninhalt, nicht an den Bildbytes: andere Poppler-Versionen zeichnen leicht anders.
    const id=c=>'seite-'+p.number+'-'+digest(fileId+JSON.stringify({...c,image:null})).slice(0,20);
    const legacyPacketId=id(content);
    const pageEvidence=Object.fromEntries(Object.entries(p.evidence??{}).map(([k,items])=>[k,
      Array.isArray(items)&&!['alternatives','scanImages'].includes(k)?items.map(x=>{
        const [label,quotes]={
          scripts:['JavaScript', [x.trigger,x.code]],media:['Medium '+x.subtype,[x.label,x.alt,...(x.assets??[]).flatMap(a=>[a.alt,...(a.motion??[])])]],
          ocr:['Unsichtbarer Text',[x.text,x.status]],threads:['Artikelkette',[x.title]],
          annotations:['Anmerkung '+x.subtype,[x.label,x.alt,x.appearance]],
          linkBackgrounds:[(x.subtype??'Link')+(x.isMap?' IsMap=true':''),[x.label,x.alt,x.contents,...(x.figures??[])]],
          table:['Tabellenzelle '+x.role,[x.text,x.id,...(x.headers??[]).map(h=>h.id)]],
        }[k];
        return {...x,anchor:anchor({id:x.object,box:x.box},[...quotes,label]),labelKey:label};
      }):items]));
    const unreadableTitle=typeof content.title==='string'?(content.title.match(/[\u0000\uFFFD]/g)??[]).length:0;
    const cleanTitle=unreadableTitle?content.title.replace(/[\u0000\uFFFD]/g,'[nicht lesbar]'):content.title;
    if(unreadableTitle&&content.titleAnchor) anchors[content.titleAnchor].quotes.push(cleanTitle);
    const current={...content,title:cleanTitle,...selectQuestions(p.features),evidence:pageEvidence,legacyPacketId,
      ...(p.detached?.length?{detached:p.detached.map(n=>project(n))}:{}),
      ...(p.continued?.length?{continued:p.continued.map(n=>project(n))}:{}),
      ...(p.appearanceText?.length?{appearanceText:p.appearanceText.map(n=>project(n))}:{}),
      ...(unreadableTitle?{unreadableTitle}:{})};
    return {packetId:id(current),...current};
  });
}
const exact=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&
  Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
// Wer ein Element nennt, darf auch den Text zitieren, der darin steht. Andere Stellen der Seite zählen nicht.
function insideQuotes(packet,place) {
  const find=list=>{for(const n of list??[]) {if(n.anchor===place) return n;const hit=find(n.items);if(hit) return hit;}return null;};
  const texts=n=>[n.text,n.actualText,...(n.items??[]).flatMap(texts)].filter(t=>typeof t==='string');
  const node=find(packet.tree);
  return node?texts(node):[];
}
export function validateAnswer(packet, answer) {
  if(typeof answer==='string') try {answer=JSON.parse(answer);} catch {throw Error('Antwort ist kein gültiges JSON.');}
  if(!exact(answer,['packetId','findings'])||typeof answer.packetId!=='string'||
     (answer.packetId!==packet.packetId&&answer.packetId!==packet.legacyPacketId)||
     !Array.isArray(answer.findings)||answer.findings.length>100) throw Error('Antwort hat ein falsches Format oder gehört zu einem anderen Paket.');
  const findings=[], rejected=[];
  for(const a of answer.findings) {
    if(!exact(a,['condition','place','evidence','certainty'])||
      typeof a.condition!=='string'||!Object.hasOwn(packet.questions??questions,a.condition)||
      (answer.packetId!==packet.packetId&&!Object.hasOwn(legacyQuestions,a.condition))||typeof a.place!=='string'||!/^a[1-9]\d*$/.test(a.place)||
      !['sure','unsure'].includes(a.certainty)||typeof a.evidence!=='string'||
      !a.evidence.trim()||a.evidence.length>2000) {
      rejected.push('Ein Eintrag hat ein falsches Format.');continue;
    }
    const loc=packet.anchors[a.place];
    if(!loc||![...loc.quotes,...insideQuotes(packet,a.place)].some(q=>q.includes(a.evidence))) {
      rejected.push('Ein Zitat steht nicht an der angegebenen Stelle im Paket.');continue;
    }
    findings.push({condition:a.condition,page:a.condition==='06-004'&&a.place===packet.titleAnchor?null:packet.page,place:{anchor:a.place,
      box:loc.box,object:loc.object},evidence:a.evidence,source:'looking',certainty:a.certainty});
  }
  return {findings,rejected};
}

export function filesProvider(out, answersPath) {
  return {async review(packet,image) {
    const dir=join(out,'pakete',packet.packetId);
    mkdirSync(dir,{recursive:true});
    writeFileSync(join(dir,'packet.json'),json(packet),{mode:0o600});
    writeFileSync(join(dir,'seite.txt'),outline(packet),{mode:0o600});
    writeFileSync(join(dir,'page.jpg'),image,{mode:0o600});
    writeFileSync(join(dir,'anleitung.txt'),instructions+'\n',{mode:0o600});
    if(!answersPath) return null;
    let source=join(answersPath,packet.packetId+'.json');
    let stat;
    try {stat=statSync(source);} catch(e) {
      if(e.code!=='ENOENT') throw e;
      if(!packet.legacyPacketId) return null;
      source=join(answersPath,packet.legacyPacketId+'.json');
      try {stat=statSync(source);} catch(e) {if(e.code==='ENOENT') return null;throw e;}
    }
    if(!stat.isFile()||stat.size>1024*1024) throw Error('Die Antwortdatei ist keine Datei oder zu gross.');
    return readFileSync(source,'utf8');
  }};
}
