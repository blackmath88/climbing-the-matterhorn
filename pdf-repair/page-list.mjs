import {isolated, locate, nodeText} from './finding-repairs.mjs';
import {fail, list} from './pdf.mjs';
import {textUnits} from './page-proof.mjs';
import {outline, outside, overlap, pageMark, parentEntry, picture, writeBacklinks} from './page-repairs.mjs';

const bullet=/^(?:[•◦▪‣–-]|[1-9]\d{0,6}[.)])(?=\s|$)/u;
const formats={'•':'/Disc','◦':'/Circle','▪':'/Square','‣':'/None','–':'/None','-':'/None'};
const containers=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const show=new Set(['Tj','TJ',"'",'"']);
export function bound(d,m,label){
  const {ops,mark,position,at}=pageMark(d,m);
  if(mark.parent||Object.keys(m.props??{}).some(k=>k!=='/MCID'))return;
  const relevant=ops.slice(at+1,mark.endIndex);
  if(relevant.some(o=>['Do','sh','f','f*','F','S','s','b','B','B*','b*'].includes(o.op)))return;
  const first=relevant.findIndex(o=>show.has(o.op)),second=relevant.findIndex((o,i)=>i>first&&show.has(o.op));
  if(first<0)return;
  if(m.events[0].text.trim()===label&&second>=0){
    const close=relevant.findIndex((o,i)=>i>first&&o.op==='ET');
    const open=relevant.findIndex((o,i)=>i>first&&o.op==='BT');
    const boundary=close>0&&open>close&&open<second?at+2+close:at+1+second;
    return {page:m.page,position,at,before:boundary};
  }
  const o=relevant[first], target=at+1+first;
  if(!['TJ','Tj'].includes(o.op)||o.args.length!==1)return;
  const parts=o.op==='Tj'?[o.args[0]]:o.args[0];
  if(!Array.isArray(parts))return;
  const {u,decoder}=textUnits(d,m.page,position,{decode:true})(target)??{};
  if(!decoder||!u)return;
  let prefix='';
  for(const [part,b] of parts.entries()){
    if(typeof b==='number')continue;
    if(!Buffer.isBuffer(b)||b.length%u)return;
    for(let i=0;i<b.length;i+=u){
      const g=decoder(b.subarray(i,i+u));
      if(!g||g.some(x=>x.unreadable))return;
      prefix+=g.map(x=>x.text).join('');
      if(prefix===label){
        if(i+u===b.length&&!parts.slice(part+1).some(Buffer.isBuffer))return;
        const end=relevant.findIndex((o,i)=>i>first&&o.op==='ET');
        if(mark.text===0&&end<0)return;
        return {page:m.page,position,at,before:target,text:i+u<b.length?{part,byte:i+u}:{part:part+1},
          ...(mark.text===0?{reframe:{from:target,until:at+1+end}}:{})};
      }
      if(!label.startsWith(prefix))return;
    }
  }
}
export function proposeSplitList(d,f){
  const p=d.c.pages[f.page-1];
  if(!p)return outside('Für den Listenhinweis fehlt die Seite.');
  const candidate=n=>n?.role==='/P'&&n.page===f.page&&n.items.length===1&&n.marks.length===1&&
    Boolean(bullet.exec(nodeText(n)))&&n.marks[0].events.length&&
    n.marks[0].events.every(e=>e.kind==='text'&&e.text&&!e.clipped);
  const make=n=>{
    const parent=n.parent;
    if(!parent||!containers.has(parent.role)||parent.items.length!==parent.children.length||!isolated(d,parent))return;
    let first=parent.children.indexOf(n),last=first;
    while(first>0&&candidate(parent.children[first-1]))first--;
    while(last+1<parent.children.length&&candidate(parent.children[last+1]))last++;
    return {parent,first,group:parent.children.slice(first,last+1)};
  };
  let n=locate(d,f)?.n;
  if(!n&&f.place.box){
    const groups=new Map();
    for(const k of d.c.nodes.filter(candidate))if(overlap(f.place.box,picture(p,k.box))&&
      (!f.place.object||k.marks[0].stream===f.place.object)){
      const a=make(k);if(a)groups.set(a.group[0].ref,k);
    }
    if(groups.size===1)n=[...groups.values()][0];
  }
  if(!candidate(n))return outside('Für die Trennung fehlt ein eindeutig markierter Listenabsatz.');
  const hit=make(n);
  if(!hit||hit.group.length<2||hit.group.length>60)return outside('Die Liste ist nicht als kurze Gruppe von Nachbarabsätzen erkennbar.');
  const {parent,group}=hit;
  const labels=group.map(n=>nodeText(n).match(bullet)[0]), num=labels[0].match(/^(\d+)([.)])$/);
  const format=num&&labels.every((l,i)=>l===String(Number(num[1])+i)+num[2])?'/Decimal':
    labels.every(l=>l===labels[0])?formats[labels[0]]:null;
  if(!format)return outside('Die Listenzeichen sind nicht gleichartig oder fortlaufend.');
  const c=d.c;
  if(['/L','/LI','/Lbl','/LBody'].some(role=>Object.hasOwn(c.get(c.root['/RoleMap'])??{},role)))
    return outside('Die PDF deutet eine Listenkennzeichnung um.');
  const slot=parentEntry(d,p.ref), rows=[];
  for(const [i,n] of group.entries()){
    const m=n.marks[0], k=list(c.get(n.dict['/K']))[0];
    if(!isolated(d,n)||Object.keys(n.dict).some(k=>!['/Type','/P','/Pg','/S','/K'].includes(k))||
      !Number.isSafeInteger(m.mcid)||m.scope!==p.ref||slot.backlinks[m.mcid]!==n.ref||
      k!==m.mcid&&(k?.['/Type']!=='/MCR'||k['/Stm']!==undefined||k['/MCID']!==m.mcid))
      return outside('Ein Listeneintrag teilt seine Zuordnung oder hat weitere Angaben.');
    const t=bound(d,m,labels[i]);
    if(!t)return outside('Mindestens eine Grenze zwischen Listenzeichen und Text ist nicht sicher.');
    rows.push({object:n.ref,mcid:m.mcid,target:t});
  }
  const boxes=group.map(n=>picture(p,n.box));
  if(boxes.some(x=>!x))return outside('Nicht alle Listeneinträge lassen sich im Bild zeigen.');
  const box=[Math.min(...boxes.map(x=>x[0])),Math.min(...boxes.map(x=>x[1])),
    Math.max(...boxes.map(x=>x[2])),Math.max(...boxes.map(x=>x[3]))];
  return outline(d,f,{object:rows[0].object,box,area:'liste:'+rows[0].object,
    title:'Sollen diese '+rows.length+' Absätze als eine Liste gelesen werden?',
    before:'Einzelne Absätze. Das Listenzeichen und der Text sind gemeinsam markiert.',
    after:'Eine Liste. Jeder Eintrag trennt das Listenzeichen vom Text.',
    change:'Text, Reihenfolge und Seitenbild bleiben gleich.',
    edit:{op:'page-list',parent:parent.ref,pageRef:p.ref,rows,format,slot:{tree:slot.tree,key:slot.key,index:slot.index}}});
}
export function stageList(d,raw,e,{get,allocate,enqueue,nextId,editedNodes}){
  for(const r of [e.parent,...e.rows.map(r=>r.object)]){
    if(editedNodes.has(r))fail('Zwei Freigaben ändern dieselbe Listengruppe.');
    editedNodes.add(r);
  }
  const parent=get(e.parent), kids=[...list(get(parent['/K']))], start=kids.indexOf(e.rows[0].object);
  if(start<0||!e.rows.every((r,i)=>kids[start+i]===r.object))fail('Die Listenabsätze sind nicht mehr Nachbarn.');
  const base={'/Type':'/StructElem','/Pg':e.pageRef};
  const container=allocate({...base,'/S':'/L','/P':e.parent,
    '/K':e.rows.map(r=>r.object),'/A':{'/O':'/List','/ListNumbering':e.format}});
  kids.splice(start,e.rows.length,container);parent['/K']=kids;
  writeBacklinks(d,raw,e.slot,links=>{
    for(const r of e.rows){
      if(links[r.mcid]!==r.object)fail('Die Zuordnung eines Listenabsatzes ist nicht eindeutig.');
      const id=nextId(links,e.pageRef), item=get(r.object);
      const label=allocate({...base,'/S':'/Lbl','/P':r.object,'/K':r.mcid});
      const body=allocate({...base,'/S':'/LBody','/P':r.object,'/K':id});
      Object.assign(item,{'/S':'/LI','/P':container,'/K':[label,body]});
      links[r.mcid]=label;links[id]=body;
      enqueue(r.target,{kind:'split',at:r.target.at,before:r.target.before,text:r.target.text,reframe:r.target.reframe,
        left:{tag:'/Lbl',props:{'/MCID':r.mcid}},right:{tag:'/LBody',props:{'/MCID':id}}});
    }
  });
}
