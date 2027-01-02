import {pdfString} from '../pdf-guide/upstream/reader.mjs';
import {isolated, locate, nodeText, roleFor, scopes} from './finding-repairs.mjs';
import {dict, fail, list} from './pdf.mjs';
import {outline, outside, overlap, picture} from './page-repairs.mjs';

const groups=new Set(['/THead','/TBody','/TFoot']);
export const pageTableConditions=new Set(['15-001','15-002','15-003','15-005']);
function attributes(d,n){
  const c=d.c, raw=c.get(n.dict['/A']), entries=list(raw);
  if(n.dict['/C']!==undefined||n.dict['/R']!==undefined||entries.some(q=>!dict(c.get(q))))return null;
  const owners=entries.map((q,i)=>[c.get(q),i]).filter(([q])=>c.get(q['/O'])==='/Table');
  if(owners.length>1)return null;
  return {entries,owner:owners[0]?.[1]??-1,wasArray:Array.isArray(raw),table:owners[0]?.[0]??{}};
}
const range=(start,len)=>Array.from({length:len},(_,i)=>start+i);
export function tableGrid(d,table){
  if(table?.role!=='/Table'||table.items.length!==table.children.length)return null;
  const captions=table.children.filter(n=>n.role==='/Caption');
  if(captions.length>1||captions.length===1&&captions[0]!==table.children[0]&&captions[0]!==table.children.at(-1))return null;
  const sections=table.children.filter(n=>n.role!=='/Caption');
  const grouped=sections.some(n=>groups.has(n.role));
  if(grouped&&sections.some(n=>!groups.has(n.role)||n.items.length!==n.children.length||
    n.children.length===0||n.children.some(k=>k.role!=='/TR')))return null;
  if(grouped){
    const roles=sections.map(n=>n.role);
    if(roles.filter(r=>r==='/THead').length>1||roles.filter(r=>r==='/TFoot').length>1||
       roles.indexOf('/THead')>0||roles.includes('/TFoot')&&roles.at(-1)!=='/TFoot')return null;
  }
  const rows=grouped?sections.flatMap(n=>n.children):sections;
  if(rows.length<2||rows.length>100||rows.some(r=>r.role!=='/TR'||r.items.length!==r.children.length))return null;
  const grid=rows.map(()=>[]), cells=[];
  let width=0;
  for(const [r,row] of rows.entries()){
    let c=0;
    for(const n of row.children){
      while(grid[r][c])c++;
      const a=attributes(d,n);
      if(!['/TH','/TD'].includes(n.role)||!a||!n.ref)return null;
      const rs=d.c.get(a.table['/RowSpan'])??1, cs=d.c.get(a.table['/ColSpan'])??1;
      if(!Number.isSafeInteger(rs)||!Number.isSafeInteger(cs)||rs<1||cs<1||c+cs>64||r+rs>rows.length||
         grouped&&rows[r+rs-1].parent!==row.parent)return null;
      const cell={n,a,r,c,rs,cs,group:grouped?row.parent.role:null};
      for(const y of range(r,rs))for(const x of range(c,cs)){
        if(grid[y][x])return null;
        grid[y][x]=cell;
      }
      cells.push(cell);c+=cs;width=Math.max(width,c);
    }
  }
  if(width<2||grid.some(row=>range(0,width).some(i=>!row[i])))return null;
  const headRows=grouped?sections.find(n=>n.role==='/THead')?.children.length??0:1;
  return {cells,rows,headRows,width};
}
const tableFor=n=>groups.has(n?.parent?.parent?.role)?n.parent.parent.parent:n?.parent?.parent;
const label=c=>'«'+nodeText(c.n).slice(0,90)+'» (Zeile '+(c.r+1)+', Spalte '+(c.c+1)+')';
const interval=(a,al,b,bl)=>Math.min(a+al,b+bl)>Math.max(a,b);
const inside=(a,al,b,bl)=>b<=a&&b+bl>=a+al;
const rowApplies=(h,c)=>h.c+h.cs<=c.c&&interval(h.r,h.rs,c.r,c.rs);
const colApplies=(h,c)=>h.r+h.rs<=c.r&&interval(h.c,h.cs,c.c,c.cs);
const scopeOf=(d,c)=>d.c.get(c.a.table['/Scope']);
const headersOf=(d,c)=>d.c.get(c.a.table['/Headers']);
const attrSpec=(a)=>({entries:a.entries,owner:a.owner,wasArray:a.wasArray,table:a.table});
function associations(d,f,g,c,base){
  const headers=g.cells.filter(x=>x.n.role==='/TH'), refs=new Map();
  for(const h of headers){
    const id=pdfString(d.c.get(h.n.dict['/ID']));
    if(id){if(refs.has(id))return outside('Zwei Tabellenköpfe teilen dieselbe Kennung.');refs.set(id,h);}
  }
  const hasAssociations=g.cells.some(x=>headersOf(d,x)!==undefined);
  if(hasAssociations){
    for(const [id,h] of refs)
      if(d.c.nodes.filter(n=>pdfString(d.c.get(n.dict['/ID']))===id).length!==1||!isolated(d,h.n))
        return outside('Die Kennung eines vorhandenen Tabellenkopfs ist nicht eindeutig.');
    const old=headersOf(d,c);
    if(!Array.isArray(old)||!old.length)return outside('Die fehlenden Zuordnungen sind nicht eindeutig abzugrenzen.');
    const missing=old.map(v=>pdfString(d.c.get(v))).map((v,i)=>refs.has(v)?-1:i).filter(i=>i>=0);
    if(missing.length!==1)return outside('Es fehlt nicht genau eine Zuordnung zu einem Tabellenkopf.');
    const used=new Set(old.map(v=>pdfString(d.c.get(v))));
    const candidates=[...refs].filter(([id,h])=>!used.has(id)&&(rowApplies(h,c)||colApplies(h,c)));
    if(!candidates.length||candidates.length>20)return outside('Kein eindeutiger Bereich für die fehlende Zuordnung.');
    const choices=candidates.map(([id,h],i)=>({label:(i+1)+'. '+label(h),value:h.n.dict['/ID']}));
    return outline(d,f,{...base,title:'Welcher Kopf gehört zu dieser Tabellenzelle?',
      before:'Bei '+label(c)+' zeigt eine Zuordnung auf keine vorhandene Kennung.',after:'Die Zuordnung zeigt auf den gewählten Kopf.',
      ask:'Tabellenkopf',options:choices.map(x=>x.label),edit:{op:'page-table-link',object:c.n.ref,
        attrs:attrSpec(c.a),old,index:missing[0],choices}});
  }
  if(g.headRows<2||headers.length<2||g.cells.some(x=>!isolated(d,x.n))||
     headers.some(h=>!['/Row','/Column'].includes(scopeOf(d,h))||h.n.dict['/ID']!==undefined)||
     d.c.root['/IDTree']!==undefined||d.c.nodes.some(n=>n.dict['/ID']!==undefined))
    return outside('Die Zuordnungen lassen sich nicht sicher für die ganze Tabelle bestimmen.');
  const ids=new Map(headers.map(h=>[h,'Tabellenkopf-'+(h.r+1)+'-'+(h.c+1)])), writes=[];
  for(const x of g.cells){
    const left=headers.filter(h=>h!==x&&scopeOf(d,h)==='/Row'&&rowApplies(h,x));
    const above=headers.filter(h=>h!==x&&scopeOf(d,h)==='/Column'&&colApplies(h,x));
    if(left.some(h=>!inside(x.r,x.rs,h.r,h.rs))||above.some(h=>!inside(x.c,x.cs,h.c,h.cs))||
       x.n.role==='/TD'&&(!above.length||!left.length))
      return outside('Mindestens eine Zelle hat überlappende oder fehlende Tabellenköpfe.');
    const related=[...left,...above].map(h=>ids.get(h));
    if(related.length||ids.has(x))writes.push({object:x.n.ref,attrs:attrSpec(x.a),headers:related,...(ids.has(x)?{id:ids.get(x)}:{})});
  }
  const boxes=g.cells.map(x=>x.n.page===f.page?picture(d.c.pages[f.page-1],x.n.box):null);
  if(boxes.some(b=>!b))return outside('Nicht alle betroffenen Zellen sind auf derselben Seite sicher sichtbar.');
  const box=[Math.min(...boxes.map(b=>b[0])),Math.min(...boxes.map(b=>b[1])),
    Math.max(...boxes.map(b=>b[2])),Math.max(...boxes.map(b=>b[3]))];
  return {...outline(d,f,{...base,box,area:'tabelle:'+tableFor(c.n).ref,title:'Sollen diese Zeilen- und Spaltenköpfe den Zellen zugeordnet werden?',
    before:'Die Tabelle hat mehrere Kopfzeilen, aber keine ausdrücklichen Zuordnungen.',
    after:'Jede betroffene Zelle nennt ihre passenden Köpfe. Die Verbindungen folgen dem geprüften Raster.',
    edit:{op:'page-table-associations',writes,root:d.c.catalog['/StructTreeRoot']}}),
    context:g.cells.filter(x=>x.n.role==='/TD').map(x=>label(x)+': '+headers.filter(h=>
      scopeOf(d,h)==='/Row'?rowApplies(h,x):colApplies(h,x)).map(label).join(', ')).join('; ')};
}
export function proposeTable(d,f){
  const p=d.c.pages[f.page-1];
  if(!p)return outside('Für den Tabellenhinweis fehlt die Seite.');
  let n=locate(d,f)?.n;
  if(!n&&f.place.box){
    const candidates=d.c.nodes.filter(n=>n.page===f.page&&['/TH','/TD'].includes(n.role)&&
      isolated(d,n)&&(!f.place.object||n.marks.some(m=>m.stream===f.place.object))&&overlap(f.place.box,picture(p,n.box)));
    if(candidates.length===1)n=candidates[0];
  }
  if(!n||!['/TH','/TD'].includes(n.role))return outside('Die betroffene Tabellenzelle ist nicht eindeutig.');
  const table=tableFor(n), g=tableGrid(d,table);
  const c=g?.cells.find(x=>x.n===n);
  if(!c)return outside('Die Spalten und Zeilen ergeben kein lückenloses Raster ohne Überlappungen.');
  const box=picture(p,n.box);
  if(!box)return outside('Die Zelle lässt sich auf der Seite nicht sicher zeigen.');
  const base={object:n.ref,box,area:'zelle:'+n.ref,change:'Die sichtbare Tabelle bleibt gleich.'};
  if(f.condition==='15-005')return associations(d,f,g,c,base);
  const missing=f.condition==='15-003', target=f.condition==='15-001'?'Zeile':f.condition==='15-002'?'Spalte':null;
  if(n.role!==(missing?'/TH':'/TD')||scopeOf(d,c)!==undefined||headersOf(d,c)!==undefined||
     n.dict['/ID']!==undefined||missing&&g.cells.some(x=>headersOf(d,x)!==undefined)||
     target==='Zeile'&&(c.c!==0||c.cs===g.width)||target==='Spalte'&&c.r>=g.headRows)
    return outside('Die Zelle passt nicht zur gemeldeten Kopfzeile oder hat bereits eine Zuordnung.');
  if(!missing)roleFor(d,n,'/TH');
  return outline(d,f,{...base,title:missing?'Für welche Zellen ist '+label(c)+' der Kopf?':
    'Soll '+label(c)+' als Kopf für diese '+target+' gelesen werden?',
    before:(missing?'Kopf ohne Richtung: ':'Datenzelle: ')+label(c)+'.',
    after:missing?'Kopf mit der gewählten Richtung.':'Kopf für diese '+target+'.',
    ask:missing?'Gilt für':null,options:missing?Object.keys(scopes):null,
    edit:{op:'page-table-scope',object:n.ref,target,attrs:attrSpec(c.a)}});
}
function setTable(n,a,delta){
  const entries=[...a.entries], next={...a.table,'/O':'/Table',...delta};
  if(a.owner<0)entries.push(next);else entries[a.owner]=next;
  n['/A']=a.wasArray||entries.length!==1?entries:entries[0];
}
export function stageTable(d,e,value,{get,editedNodes}){
  const hold=r=>{
    if(editedNodes.has(r))fail('Zwei Freigaben ändern dieselbe Tabellenangabe.');
    editedNodes.add(r);return get(r);
  };
  if(e.op==='page-table-scope'){
    const scope=scopes[e.target??value], n=hold(e.object);
    if(!scope)fail('Für den Tabellenkopf fehlt die Richtung.');
    if(e.target)n['/S']=roleFor(d,null,'/TH');
    setTable(n,e.attrs,{'/Scope':scope});
  }else if(e.op==='page-table-link'){
    const chosen=e.choices.find(x=>x.label===value);
    if(!chosen)fail('Der gewählte Tabellenkopf ist unbekannt.');
    const headers=[...e.old];headers[e.index]=chosen.value;
    setTable(hold(e.object),e.attrs,{'/Headers':headers});
  }else if(e.op==='page-table-associations'){
    const names=[];
    for(const x of e.writes){
      const n=hold(x.object);
      if(x.id){n['/ID']='u:'+x.id;names.push([n['/ID'],x.object]);}
      if(x.headers.length)setTable(n,x.attrs,{'/Headers':x.headers.map(id=>'u:'+id)});
    }
    hold(e.root)['/IDTree']={'/Names':names.sort(([a],[b])=>a<b?-1:a>b?1:0).flat()};
  }else fail('Unbekannte Tabellenänderung.');
}
