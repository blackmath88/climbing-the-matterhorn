import {isolated, locate, nodeText, roleFor} from './finding-repairs.mjs';
import {dict, fail, list} from './pdf.mjs';
import {outline, outside, overlap, pageMark, parentEntry, picture, writeBacklinks} from './page-repairs.mjs';

export const pageFigureConditions=new Set(['13-001','13-006','13-008','12-001']);
// Ersatztext verdrängt beim Vorlesen alles, was im Tag steht. Darum muss er jeden
// sichtbaren Buchstaben und jede Ziffer in derselben Reihenfolge enthalten.
const letters=s=>(s??'').normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase();
export function keepWords(visible,value){
  if(!letters(value).includes(letters(visible)))
    fail('Ihr Text würde vorhandene Wörter verdrängen. Erfassen Sie den ganzen Wortlaut der Stelle: «'+visible.replace(/\s+/gu,' ').trim().slice(0,300)+'».');
}
const groups=new Set(['/Document','/Part','/Art','/Sect','/Div']);
const areaKeys=new Set(['/Type','/P','/S','/Pg','/K','/Alt','/A']);
function markReadable(m,p){
  return m.mcid!==null&&!m.artifact&&!m.children.length&&m.page===p.n&&m.events.length>0&&
    m.events.every(e=>!e.clipped&&e.box&&['image','path','text'].includes(e.kind))&&
    !m.actual&&!m.lang;
}
const union=boxes=>[Math.min(...boxes.map(b=>b[0])),Math.min(...boxes.map(b=>b[1])),
  Math.max(...boxes.map(b=>b[2])),Math.max(...boxes.map(b=>b[3]))];
const contains=(a,b,t=0)=>a&&b&&b[0]>=a[0]-t&&b[1]>=a[1]-t&&b[2]<=a[2]+t&&b[3]<=a[3]+t;
function layout(d,n){
  const c=d.c, source=c.get(n.dict['/A']), items=list(source);
  if(n.dict['/C']!==undefined||n.dict['/R']!==undefined||items.some(x=>!dict(c.get(x))))return null;
  const a=items.map((x,i)=>[c.get(x),i]).filter(([x])=>c.get(x['/O'])==='/Layout');
  if(a.length>1)return null;
  return {items,useArray:Array.isArray(source),index:a[0]?.[1]??-1,old:a[0]?.[0]??null};
}
function figureArea(d,p,n,notes){
  const boxes=n.map(x=>{
    const b=d.c.get(layout(d,x)?.old?.['/BBox']);
    return Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&contains(b,x.box,1)?b:x.box;
  });
  if(boxes.some(b=>!b))return null;
  const measured=union(boxes);
  if(notes&&p.rotate%360===0){
    const [x,y,u,v]=p.box,w=u-x,h=v-y;
    const report=[x+notes[0]*w,v-notes[3]*h,x+notes[2]*w,v-notes[1]*h];
    if(contains(report,measured,2)&&insideTight(report,measured))return union([report,measured]);
  }
  return measured;
}
const insideTight=(outer,b)=>contains(b,outer,Math.max(6,0.12*Math.max(b[2]-b[0],b[3]-b[1])));
export function proposeFigure(d,f){
  const {c}=d,p=c.pages[f.page-1];
  if(!p)return outside('Für diesen Hinweis fehlt die Seite.');
  const replacement=['13-008','12-001'].includes(f.condition), merged=f.condition==='13-006';
  const valid=n=>n&&n.page===p.n&&n.ref&&isolated(d,n)&&!n.children.length&&!n.objects.length&&
    n.items.length===n.marks.length&&n.marks.length&&n.marks.every(m=>markReadable(m,p));
  const roles=f.condition==='13-001'?['/P','/Span','/Div']:f.condition==='12-001'?['/Span','/P','/Figure']:['/Figure'];
  let selected=locate(d,f)?.n;
  let nodes=selected?[selected]:[];
  if(merged||!selected){
    const choices=c.nodes.filter(n=>roles.includes(n.role)&&valid(n)&&
      (!f.place.object||[n.ref,...n.marks.flatMap(m=>[m.stream,m.object])].includes(f.place.object)||merged)&&
      overlap(f.place.box,picture(p,n.box)));
    if(merged){
      if(!f.place.box||choices.length<2||choices.length>20||
        choices.some(n=>!contains(f.place.box,picture(p,n.box),0.012))||
        selected&&!choices.includes(selected))
        return outside('Die Teile der Abbildung brauchen einen gemeinsamen, eindeutig gezeigten Bereich.');
      nodes=choices;
    }else if(choices.length===1)nodes=choices;
  }
  if(nodes.length<1||nodes.some(n=>!valid(n)||!roles.includes(n.role)||
     n.dict['/ActualText']!==undefined||!layout(d,n)))return outside('Die Stelle hat keine eindeutige eigene Kennzeichnung oder bereits Ersatztext.');
  selected=nodes[0];
  const events=nodes.flatMap(n=>n.marks.flatMap(m=>m.events));
  if(f.condition!=='12-001'&&!events.some(e=>e.kind!=='text'))
    return outside('Die markierte Stelle enthält keine eindeutig abgegrenzte Grafik.');
  if(replacement&&f.condition==='12-001'&&selected.dict['/Alt']!==undefined)
    return outside('Die Stelle hat eine vorhandene Beschreibung, die nicht automatisch ersetzt wird.');
  const bounds=figureArea(d,p,nodes,f.place.box), box=picture(p,bounds);
  if(!box)return outside('Der Bildbereich lässt sich nicht zuverlässig zeigen.');
  const base={object:selected.ref,box,area:'bild:'+selected.ref,
    title:replacement?'Welcher Text soll an dieser Stelle gelesen werden?':'Was vermittelt diese Abbildung?',
    ask:replacement?'Ihr Ersatztext':'Ihre Beschreibung',
    before:replacement?'Der gezeigte Inhalt hat keinen Ersatztext.'+(letters(nodeText(selected))?' Jetziger Wortlaut: «'+nodeText(selected).replace(/\s+/gu,' ').trim().slice(0,300)+'». Ihr Text muss ihn vollständig enthalten.':''):
      merged?'Die Zeichnung ist in '+nodes.length+' Teile mit einzelnen Kennzeichnungen aufgeteilt.':
      'Die Grafik ist nicht als Abbildung gekennzeichnet.'+(letters(nodeText(selected))?' Darin steht auch Text: «'+nodeText(selected).replace(/\s+/gu,' ').trim().slice(0,300)+'». Nehmen Sie Wichtiges in Ihre Beschreibung auf, denn nur sie wird vorgelesen.':''),
    after:replacement?'An dieser Stelle wird Ihr Ersatztext gelesen.':'Eine Abbildung mit Ihrer Beschreibung.',
    change:'Das Seitenbild bleibt gleich. Das Werkzeug schreibt keinen Text für Sie.'};
  if(replacement)return outline(d,f,{...base,edit:{op:'page-figure-text',object:selected.ref,visible:nodeText(selected)}});
  const changeRole=f.condition==='13-001';
  if(changeRole)roleFor(d,selected,'/Figure');
  const targetsFor=tag=>nodes.flatMap(n=>n.marks).filter(m=>m.tag!==tag).map(m=>{
      const t=pageMark(d,m);
      if(Object.keys(m.props??{}).some(k=>k!=='/MCID')||t.mark.parent)
        fail('Eine Bildmarkierung hat Zusatzangaben oder liegt in einer anderen Markierung.');
      return {page:m.page,position:t.position,at:t.at,mcid:m.mcid,tag,...(t.form?{form:t.form}:{})};
    });
  if(!merged)return outline(d,f,{...base,edit:{op:'page-figure-alt',object:selected.ref,changeRole,
    ...(changeRole?{area:bounds,layout:layout(d,selected),targets:targetsFor('/Figure'),block:groups.has(selected.parent?.role)}:{})}});
  const parent=selected.parent, index=parent?.children.indexOf(selected);
  if(!parent||!groups.has(parent.role)||!isolated(d,parent)||parent.items.length!==parent.children.length||
     nodes.some((n,i)=>n!==parent.children[index+i]||Object.keys(n.dict).some(k=>!areaKeys.has(k))||
       n.marks.some(m=>m.scope!==p.ref)||Object.keys(layout(d,n).old??{}).some(k=>!['/O','/BBox','/Placement'].includes(k))||
       layout(d,n).old?.['/Placement']!==layout(d,selected).old?.['/Placement']||
       layout(d,n).items.length>1))
    return outside('Die Teile stehen nicht als einfache Nachbarn in der Lesereihenfolge.');
  if(parent.role==='/Div'&&parent.children.length===nodes.length&&
     Object.keys(parent.dict).every(k=>areaKeys.has(k))&&parent.dict['/Alt']===undefined&&layout(d,parent)){
    roleFor(d,parent,'/Figure');roleFor(d,selected,'/Span');
    return outline(d,f,{...base,object:parent.ref,area:'bildgruppe:'+parent.ref,
      edit:{op:'page-figure-wrap',object:parent.ref,children:nodes.map(n=>n.ref),area:bounds,
        layout:layout(d,parent),targets:targetsFor('/Span')}});
  }
  const slot=parentEntry(d,p.ref);
  const originals=nodes.map(n=>({object:n.ref,mcids:n.marks.map(m=>m.mcid),kids:list(c.get(n.dict['/K']))}));
  if(originals.some(x=>x.mcids.length!==x.kids.length||x.mcids.some(m=>slot.backlinks[m]!==x.object)))
    return outside('Die Zuordnung der einzelnen Bildteile ist nicht eindeutig.');
  return outline(d,f,{...base,edit:{op:'page-figure-merge',object:selected.ref,parent:parent.ref,originals,
    area:bounds,layout:layout(d,selected),targets:targetsFor('/Figure'),slot:{tree:slot.tree,key:slot.key,index:slot.index}}});
}
function setLayout(n,l,bounds,block=false){
  const items=[...l.items], next={...l.old,'/O':'/Layout','/BBox':bounds};
  if(block&&next['/Placement']===undefined)next['/Placement']='/Block';
  if(l.index<0)items.push(next);else items[l.index]=next;
  n['/A']=l.useArray||items.length!==1?items:items[0];
}
export function stageFigure(d,raw,e,value,{get,editedNodes,enqueue}){
  if(!value)fail('Für diese Stelle fehlt der von Ihnen geschriebene Text.');
  const hold=r=>{
    if(editedNodes.has(r))fail('Zwei Freigaben ändern dieselbe Abbildung.');
    editedNodes.add(r);return get(r);
  };
  const n=hold(e.object);
  if(e.op==='page-figure-text'){
    keepWords(e.visible,value);
    n['/ActualText']='u:'+value;
  }else if(e.op==='page-figure-alt'){
    n['/Alt']='u:'+value;
    if(e.changeRole){n['/S']=roleFor(d,null,'/Figure');setLayout(n,e.layout,e.area,e.block);}
  }else if(e.op==='page-figure-wrap'){
    n['/S']=roleFor(d,null,'/Figure');n['/Alt']='u:'+value;setLayout(n,e.layout,e.area,true);
    for(const id of e.children){const child=hold(id);child['/S']=roleFor(d,null,'/Span');delete child['/Alt'];}
  }else if(e.op==='page-figure-merge'){
    const parent=hold(e.parent), kids=[...list(get(parent['/K']))], start=kids.indexOf(e.object);
    if(start<0||!e.originals.every((o,i)=>kids[start+i]===o.object))fail('Die Bildteile sind nicht mehr Nachbarn.');
    for(const o of e.originals.slice(1))hold(o.object);
    kids.splice(start,e.originals.length,e.object);parent['/K']=kids;
    n['/K']=e.originals.flatMap(o=>o.kids);
    n['/Alt']='u:'+value;setLayout(n,e.layout,e.area);
    writeBacklinks(d,raw,e.slot,links=>{
      for(const o of e.originals)for(const m of o.mcids){
        if(links[m]!==o.object)fail('Ein Bildteil hat eine andere Zuordnung.');
        links[m]=e.object;
      }
    });
  }else fail('Unbekannte Änderung an einer Abbildung.');
  for(const t of e.targets??[])enqueue(t,{kind:'change',at:t.at,mark:{tag:t.tag,props:{'/MCID':t.mcid}}});
}
// qpdf's "u:" input is opportunistically encoded as PDFDocEncoding, whose
// JSON output may use "b:". Send exact UTF-16BE bytes for newly approved text
// instead; qpdf reads that back as "u:" and the exact graph proof remains strict.
export function figureWriteData(raw,selected){
  const targets=selected.flatMap(([a])=>a.edit.op.startsWith('page-figure-')?
    [[a.edit.object,a.edit.op==='page-figure-text'?'/ActualText':'/Alt']]:[]);
  if(!targets.length)return raw;
  const copy={...raw};
  for(const [id,k] of targets){
    const obj=raw['obj:'+id].value, v=obj[k];
    if(typeof v!=='string'||!v.startsWith('u:'))fail('Der genehmigte Text ist nicht speicherbar.');
    copy['obj:'+id]={value:{...obj,[k]:'b:feff'+Buffer.from(v.slice(2),'utf16le').swap16().toString('hex')}};
  }
  return copy;
}
