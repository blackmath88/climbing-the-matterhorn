import {locate,nodeText} from './finding-repairs.mjs';
import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {outline,outside,picture,ready} from './page-repairs.mjs';
import {keepWords} from './page-figure.mjs';

const covers=(outer,inner)=>outer&&inner&&inner[0]>=outer[0]-0.002&&inner[1]>=outer[1]-0.002&&
  inner[2]<=outer[2]+0.002&&inner[3]<=outer[3]+0.002;
function hasAncestorActual(n){
  for(let p=n;p;p=p.parent)if(p.dict['/ActualText']!==undefined)return true;
  return false;
}
export function proposeGridActual(d,f){
  if(!['13-008','04-001'].includes(f.condition))return null;
  const color=f.condition==='04-001';
  const refuse=()=>outside(color?
    'Schreiben Sie im Ausgangsprogramm in Worten, was die Farbe bedeutet. Wenn nur ein Teil eines Absatzes betroffen ist, trennen Sie ihn zuerst vom restlichen Text.':
    'Erfassen Sie den Wortlaut im Ausgangsprogramm als Text oder geben Sie der Zeichnung zuerst eine eigene, eindeutige Kennzeichnung.');
  if(!ready(d)||d.c.issues.length)return refuse();
  const hit=locate(d,f);
  if(!hit?.box)return refuse();
  const {n,box}=hit, [m]=n.marks;
  if(n.children.length||n.objects.length||n.marks.length!==1||hasAncestorActual(n)||
     !m.events.length||m.artifact||m.children.length||m.props?.['/ActualText']!==undefined||
     m.events.some(e=>!e.box||e.clipped||e.invisible)||d.c.pages[f.page-1].invisible.some(x=>x.target===m))return refuse();
  if(color){
    if(!['/P','/Span','/Figure'].includes(n.role)||!f.place.box||
       !covers(f.place.box,box)||!covers(f.place.box,picture(d.c.pages[f.page-1],m.box)))return refuse();
  }else if(n.role!=='/Figure'||!m.events.some(e=>['path','image'].includes(e.kind))||
     m.events.some(e=>!['path','image','text'].includes(e.kind)||e.kind==='text'&&(!e.exact||!e.text?.trim())))return refuse();
  const alt=pdfString(d.c.get(n.dict['/Alt'])), original=nodeText(n);
  if(n.dict['/Alt']!==undefined&&!alt)return refuse();
  return outline(d,f,{object:n.ref,box,area:'textersatz:'+n.ref,
    title:color?'Was bedeutet die Farbe an dieser Stelle?':'Was steht auf der gezeichneten Stelle?',
    before:(color?'Die Bedeutung der Farbe fehlt in Worten.':'Die Abbildung hat keinen eigenen Textersatz.')+
      (original?' Sichtbarer Text: «'+original.slice(0,200)+'».':'')+(alt?' Bisherige Beschreibung: «'+alt.slice(0,400)+'».':''),
    after:'Das Vorleseprogramm erhält genau den eingegebenen Wortlaut.',
    change:color?'Schreiben Sie die fehlende Bedeutung aus. Erhalten Sie alle Wörter der markierten Stelle.':
      'Tippen Sie den sichtbaren Wortlaut ab. Übernehmen Sie nur, wenn der neue Text die ganze Aussage abdeckt und die bisherige Beschreibung ersetzen darf.',
    ask:color?'Wortlaut mit der Bedeutung der Farbe':'Sichtbarer Wortlaut',edit:{op:'grid-actual',object:n.ref,
      replaceAlt:!color&&Boolean(alt),painted:!color&&original.length<=2000?original:'',visible:original}});
}
const normalize=s=>s.normalize('NFC').replace(/\s+/gu,' ').trim();
export function writeGridActual(e,v,n){
  if(e.painted&&normalize(e.painted)!==normalize(v))throw Error('Der eingegebene Wortlaut stimmt nicht mit dem klar lesbaren Text der Abbildung überein.');
  keepWords(e.visible,v);
  n['/ActualText']='u:'+v;
  if(e.replaceAlt)delete n['/Alt'];
}
