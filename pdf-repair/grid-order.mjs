import {isolated,locate,nodeText} from './finding-repairs.mjs';
import {outside,picture,ready} from './page-repairs.mjs';

const containers=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const parts=new Set(['/Sect','/Div','/P']);
const onePage=(n,page)=>n.page===page&&n.marks.every(m=>m.page===page)&&
  n.objects.every(m=>m.page===page)&&n.children.every(k=>onePage(k,page));
const plain=n=>n?.children.every((k,i)=>n.items[i]===k)&&n.items.length===n.children.length&&
  Array.isArray(n.dict['/K'])&&n.dict['/K'].length===n.children.length;
const wrap=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
const columns=(a,b)=>(a[2]<=b[0]||b[2]<=a[0])&&Math.min(a[3],b[3])>Math.max(a[1],b[1]);

export function proposeGridOrder(d,f){
  if(f.condition!=='09-001'||!ready(d)||!f.place.box||d.c.issues.length)return null;
  const hit=locate(d,f);
  if(!hit?.box||!parts.has(hit.n.role))return null;
  const {n}=hit, p=n.parent, page=d.c.pages[f.page-1];
  if(!containers.has(p?.role)||!plain(p)||!isolated(d,p))return null;
  const index=p.children.indexOf(n), matches=[];
  for(const first of [index-1,index]){
    const pair=p.children.slice(Math.max(first,0),first+2);
    if(first<0||pair.length!==2||pair.some(k=>!parts.has(k.role)||!k.box||!onePage(k,f.page)||
      !isolated(d,k)||!nodeText(k))||!columns(pair[0].box,pair[1].box))continue;
    const box=picture(page,wrap(pair[0].box,pair[1].box));
    if(!box)continue;
    const [x0,y0,x1,y1]=box, [u0,v0,u1,v1]=f.place.box;
    // Measure coverage of each candidate relative to its own size, not the page.
    const shown=pair.map(k=>picture(page,k.box));
    if(shown.some(x=>!x||Math.max(0,Math.min(x[2],u1)-Math.max(x[0],u0))<
      (x[2]-x[0])*0.8||Math.max(0,Math.min(x[3],v1)-Math.max(x[1],v0))<(x[3]-x[1])*0.8))continue;
    matches.push({pair,first,box:[x0,y0,x1,y1]});
  }
  if(matches.length!==1)return matches.length>1?
    outside('Markieren Sie im Ausgangsprogramm genau zwei zusammengehörige Nachbarn und legen Sie ihre Reihenfolge fest.'):null;
  const [{pair,first,box}]=matches;
  const order=pair.map(k=>(k.role==='/P'?'Absatz':'Abschnitt')+': '+nodeText(k).slice(0,160));
  if(order[0]===order[1])return outside('Benennen Sie die beiden Teile eindeutig und legen Sie ihre Reihenfolge im Ausgangsprogramm fest.');
  return {condition:f.condition,object:n.ref,page:f.page,box,anchor:'order:'+p.ref+':'+first,
    title:'Welcher Teil kommt zuerst?',before:'Das ist die aktuelle Lesereihenfolge.',after:'Nur die beiden Teile tauschen ihren Platz.',
    change:'Wählen Sie «Diesen Teil zuerst» beim gewünschten Teil. Übernehmen Sie die Änderung danach ausdrücklich.',
    certainty:'Die beiden Teile stehen unter derselben Kennzeichnung. Sie entscheiden, welcher Teil zuerst gelesen wird.',
    order,orderFirst:true,ask:null,kind:'clear',edit:{op:'order',object:p.ref,refs:pair.map(k=>k.ref),first}};
}
