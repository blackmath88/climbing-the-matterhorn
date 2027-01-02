import {pageBox} from '../pdf-guide/reader.mjs';
import {inbound, ordinaryTags} from './easy-entries.mjs';
import {isolated, nodeText} from './finding-repairs.mjs';
import {readString} from './language.mjs';
import {fail, list, ref} from './pdf.mjs';

const containers=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const clean=s=>s.replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/gu,' ').trim().slice(0,160);
const rect=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[0]<b[2]&&b[1]<b[3];
const rectOf=(d,n)=>n.box??(n.objects.length===1?d.c.get(n.objects[0].dict['/Rect']):null);
const overlaps=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
function labelFits(b,r){
  if(!rect(b)||!rect(r))return false;
  const h=b[3]-b[1];
  return Math.abs(b[0]-r[0])<.6*h&&b[1]>=r[3]&&b[1]-r[3]<1.4*h&&b[2]<=r[2]+.6*h||
    b[0]>=r[2]&&b[0]-r[2]<1.8*h&&b[1]>=r[1]-.2*h&&b[3]<=r[3]+.2*h||
    b[2]<=r[0]&&r[0]-b[2]<1.8*h&&b[1]>=r[1]-.2*h&&b[3]<=r[3]+.2*h;
}
function relocate(d,object,page){
  const {c}=d, hits=c.objects.filter(x=>x.page===page&&x.dict['/Subtype']==='/Widget'&&
    (!object||x.object===object||x.node.ref===object));
  if(hits.length!==1)return null;
  const [o]=hits,n=o.node,parent=n.parent,p=c.pages[page-1],r=c.get(o.dict['/Rect']);
  if(!p||!rect(r)||n.role!=='/Form'||n.page!==page||n.items.length!==1||n.objects.length!==1||
    !containers.has(parent?.role)||parent.items.length!==parent.children.length||!isolated(d,parent)||!isolated(d,n)||
    ((o.dict['/F']??0)&(1|2|32))||!p.annotations.includes(o.object)||
    c.objects.filter(x=>x.object===o.object).length!==1)return null;
  const key=parent.dict['/K'], kids=c.get(key);
  if(!Array.isArray(kids)||ref(key)&&inbound(d,key)!==1||
    kids.length!==parent.children.length||kids.some((v,i)=>!ref(v)||v!==parent.children[i].ref))return null;
  const labels=parent.children.filter(x=>x.role==='/P'&&x.page===page&&x.items.length===1&&x.marks.length===1&&
    x.marks[0].events.length===1&&!x.marks[0].artifact&&x.marks[0].events[0].kind==='text'&&
    !x.marks[0].events[0].clipped&&clean(nodeText(x))&&labelFits(x.box,r));
  if(labels.length!==1)return null;
  const [label]=labels, i=kids.indexOf(label.ref), j=kids.indexOf(n.ref), next=parent.children[i+1];
  if(i<0||j<0||j===i+1||!next||next.page!==page||!isolated(d,label))return null;
  const b=rectOf(d,next);
  if(!rect(b)||b[3]>=r[1]||parent.children.some(x=>x!==n&&x.page===page&&x.objects.some(y=>
    y.dict['/Subtype']==='/Widget'&&(labelFits(label.box,c.get(y.dict['/Rect']))||
      rect(c.get(y.dict['/Rect']))&&overlaps(r,c.get(y.dict['/Rect']))))))return null;
  const shown=pageBox(p,[Math.min(r[0],label.box[0]),Math.min(r[1],label.box[1]),Math.max(r[2],label.box[2]),Math.max(r[3],label.box[3])]);
  return shown?{n,parent,label,next,kids,shown,o}:null;
}

export function positionAction(d,f){
  if(f.condition!=='28-001')return null;
  const no={blocked:true,reason:'Legen Sie im Ausgangsprogramm fest, nach welcher Beschriftung das Feld gelesen werden soll, und exportieren Sie neu.'};
  if(!ordinaryTags(d)||!f.page)return no;
  const x=relocate(d,f.place.object,f.page);
  if(!x||f.place.box&&!overlaps(f.place.box,x.shown))return no;
  const {n,parent,label,next,shown,o}=x, option='Nach «'+clean(nodeText(label))+'»';
  const field=clean(readString(d,o.dict['/TU']))||clean(readString(d,o.dict['/T']));
  return {condition:f.condition,object:n.ref,page:f.page,box:shown,anchor:'note-position:'+n.ref,kind:'word',
    title:'Wo soll das Formularfeld gelesen werden?',before:'Das Feld steht nicht direkt nach seiner sichtbaren Beschriftung.',
    after:'Das Feld wird an der von Ihnen gewählten Stelle gelesen.',
    context:field?'Hinterlegte Feldbeschreibung: «'+field+'».':'',
    change:'Nur die Leseposition ändert sich. Die sichtbare Position und der Feldwert bleiben gleich.',
    certainty:'Die Datei zeigt eine passende Stelle. Sie wählen, ob das Feld dorthin gehört.',
    ask:'Leseposition wählen',options:[option],
    edit:{op:'note-form-position',object:n.ref,row:parent.ref,label:label.ref,before:next.ref,page:f.page}};
}
export function writePosition(d,e,at){
  const x=relocate(d,e.object,e.page);
  if(!x||x.label.ref!==e.label||x.next.ref!==e.before||x.parent.ref!==e.row)
    fail('Die gewählte Leseposition ist nicht mehr eindeutig.');
  const p=at(e.row), kids=list(d.c.get(p['/K'])).slice(), j=kids.indexOf(e.object);
  if(j<0||!kids.includes(e.label))fail('Das Feld oder seine Beschriftung steht nicht mehr an der gezeigten Stelle.');
  kids.splice(j,1);
  const i=kids.indexOf(e.label)+1;
  if(kids[i]!==e.before)fail('Der nächste Nachbar hat sich geändert. Bitte prüfen Sie das Feld erneut.');
  kids.splice(i,0,e.object);
  p['/K']=kids;
}
