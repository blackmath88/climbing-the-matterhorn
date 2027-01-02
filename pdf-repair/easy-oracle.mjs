// Test-only twins. This module is never imported by the repair commands.
import assert from 'node:assert/strict';
import {pageBox} from '../pdf-guide/reader.mjs';
import {readEasyMap} from './easy-font.mjs';
import {headingLevel,scopes} from './finding-repairs.mjs';
import {effectiveLang,languageCode,readString} from './language.mjs';
import {titleSlot} from './title.mjs';
import {gridNodeDiff,gridHintNodes,gridOracle,verifyUnusedMap} from './grid-oracle.mjs';

const rounded=b=>b?.map(v=>Math.round(v*100)/100)??null;
const rect=(d,o)=>rounded(d.c.get(o?.['/Rect']));
const tagGeom=n=>{
  const marks=[];
  function visit(x){
    for(const m of x.marks)for(const e of m.events)if(e.box)marks.push([m.page,e.kind,...rounded(e.box)]);
    for(const k of x.children)visit(k);
  }
  visit(n);return JSON.stringify(marks.sort((a,b)=>a.join(' ').localeCompare(b.join(' '))));
};
const scope=(d,n)=>d.c.get(d.c.attributes(n).find(a=>d.c.get(a['/O'])==='/Table')?.['/Scope']);
const number=(d,n)=>d.c.get(d.c.attributes(n).find(a=>d.c.get(a['/O'])==='/List')?.['/ListNumbering']);
const objOn=(d,p,id)=>p?.annotations.find(r=>r===id)?d.c.get(id):null;
const byObject=(d,r)=>d.c.nodes.find(x=>x.ref===r);
const owner=(d,page,annot)=>d.c.objects.find(x=>x.page===page&&x.object===annot)?.node;
const idOf=(d,n)=>readString(d,n.dict['/ID']);
const dataTitle=d=>titleSlot(d)?.title??null;
function interoperableRole(d,n) {
  const map=d.c.get(d.c.root?.['/RoleMap'])??{}, seen=new Set();
  let r=n.rawRole;
  while(Object.hasOwn(map,r)&&!seen.has(r)){seen.add(r);r=d.c.get(map[r]);}
  return /^\/H[1-6]$/u.test(r??'')?r:n.role;
}
const optRoles={
  '01-006':'/TH','02-001':null,'02-002':null,'13-001':'/Figure','13-003':'/Caption','13-004':'/Figure','13-005':'/Figure','13-008':'/Figure','15-005':'/TD',
  '14-002':'Hn','14-001':'Hn','14-003':'Hn','14-007':'Hn','15-001':'/TH','15-002':'/TH','15-003':'/TH',
  '16-001':'/L','16-002':'/L','17-001':'/Formula','17-002':'/Formula','19-001':'/Note','19-002':'/Reference',
  '19-003':'/Note','19-004':'/Note'
};
const isWanted=(n,r)=>!r||(r==='Hn'?headingLevel(n.role)>0:n.role===r);
function peer(d,n,want=null) {
  if(!n)return null;
  const g=tagGeom(n);
  if(g==='[]')return null;
  let candidates=d.c.nodes.filter(x=>x.page===n.page&&isWanted(x,want)&&tagGeom(x)===g);
  if(candidates.length>1){
    const direct=candidates.filter(x=>x.marks.length===n.marks.length&&x.children.length===n.children.length);
    if(direct.length===1)return direct[0];
    const same=candidates.filter(x=>x.role===n.role&&x.parent?.role===n.parent?.role);
    if(same.length===1)return same[0];
    const one=candidates.filter(x=>x.role===n.role);
    if(one.length===1)return one[0];
    return null;
  }
  return candidates[0]??null;
}
const geomKey=(d,n)=>tagGeom(n)==='[]'?JSON.stringify(n.objects.map(o=>[o.page,rect(d,o.dict)])):tagGeom(n);
function overlap(a,b) {
  if(!a||!b)return 0;
  return Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
}
const area=b=>b?(b[2]-b[0])*(b[3]-b[1]):0;
const similarity=(a,b)=>overlap(a,b)/Math.max(area(a),area(b),0.00001);
const inBox=(a,b)=>overlap(a,b)/Math.max(Math.min(area(a),area(b)),0.0000001);
export const documentConditions=new Set(['01-007','02-003','02-004','06-001','06-002','06-003','06-004','07-001','07-002',
  '20-001','20-002','20-003','21-001','25-001','26-001','26-002','31-027','31-028','31-029','17-003']);
export const annotationConditions=new Set(['28-002','28-004','28-005','28-010','28-011','28-012']);
export function exactAnnotation(d,m) {
  const p=d.c.pages[m.page-1];
  if(!p)return null;
  const kind={'28-001':'/Widget','28-002':null,'28-004':null,'28-005':'/Widget','28-010':'/Widget','28-011':'/Link','28-012':'/Link'}[m.condition];
  const candidates=p.annotations.map(r=>({r,o:d.c.get(r)})).filter(({o})=>o&&(!kind||o['/Subtype']===kind));
  if(!m.box)return candidates.length===1?candidates[0].r:null;
  const ranked=candidates.map(({r,o})=>[r,similarity(m.box,rect(d,o))]).filter(([,s])=>s>.3).sort((a,b)=>b[1]-a[1]);
  return ranked.length&&(!ranked[1]||ranked[0][1]>ranked[1][1]+.06)?ranked[0][0]:null;
}
function nodeDiff(d,n,good,m) {
  const q=peer(good,n,optRoles[m.condition]);
  if(!q)return false;
  const grid=gridNodeDiff(d,n,good,q,m,peer,inBox);
  if(grid!==undefined)return grid;
  switch(m.condition){
    case '11-007': case '11-001': case '11-002': case '11-004': case '11-005':
      return effectiveLang(d,n)!==effectiveLang(good,q);
    case '13-004': case '13-005': case '17-002':return !readString(d,n.dict['/Alt'])&&!!readString(good,q.dict['/Alt']);
    case '15-003': case '01-006':return scope(d,n)!==scope(good,q);
    case '16-001': case '16-002':return number(d,n)!==number(good,q);
    case '19-003': case '19-004':return idOf(d,n)!==idOf(good,q);
    case '09-002': case '09-004': case '09-005': case '09-006':
      return n.role!==q.role||n.parent?.role!==q.parent?.role;
    default:return n.role!==q.role;
  }
}
import {wideListHint, wideMapHint, wideOracle} from './wide-oracle.mjs';
export function hintLocations(d,good,m) {
  const mapping=wideMapHint(d,good,m);if(mapping)return mapping;
  const c=m.condition,p=d.c.pages[(m.page??(documentConditions.has(c)?1:0))-1];
  if(!p)return [];
  const at=(object,page=m.page,box=m.box)=>({condition:c,page,place:{object,box:box?pageBox(d.c.pages[page-1],box):null}});
  if(annotationConditions.has(c)){
    const a=exactAnnotation(d,m);
    return a?[at(a)]:[];
  }
  if(c==='28-001'){const a=exactAnnotation(d,m);return a?[at(a)]:[];}
  if(['28-008','28-009'].includes(c))return [at(p.ref)];
  if(documentConditions.has(c)&&!['01-007','06-003','06-004','17-003','31-027','31-028','31-029'].includes(c))
    return [at(d.raw.trailer.value['/Root'])];
  if(['01-007','06-003','06-004'].includes(c))return [at(c==='01-007'?d.raw.trailer.value['/Root']:d.c.catalog['/Metadata'],1,null)];
  if(c==='11-001'&&!d.c.lang&&good.c.lang)return [at(d.raw.trailer.value['/Root'],1,null)];
  if(['18-001','18-002','01-001','01-002','01-003','01-005'].includes(c)){
    const marks=p.marks.map(x=>[x,similarity(x.box,m.box)]).filter(([,s])=>s>.08).sort((a,b)=>b[1]-a[1]);
    return marks[0]?[at(marks[0][0].object)]:[];
  }
  let nodes=d.c.nodes.filter(n=>n.ref&&n.page===m.page&&n.box&&(!m.box||inBox(m.box,n.box)>.4));
  if(c==='01-006'&&nodes.filter(wideListHint).length===1)return nodes.filter(wideListHint).map(n=>at(n.ref));
  if(c==='14-001')nodes=nodes.filter(n=>['/P','/Span'].includes(n.role)&&n.marks.length);
  if(c==='15-004')nodes=nodes.filter(n=>n.role==='/Table');
  nodes=gridHintNodes(c,nodes,n=>nodeDiff(d,n,good,m));
  if(['14-002','14-003','14-007'].includes(c))nodes=nodes.filter(n=>headingLevel(n.role)||n.role==='/H');
  if(c==='09-001')nodes=nodes.filter(n=>nodeDiff(d,n,good,m));
  if(['13-003','13-001','13-004','13-005','19-001','19-002','15-001','15-002','15-003','11-007','01-006',
    '16-001','16-002','17-001','17-002','19-003','19-004','02-001','02-002'].includes(c)){
    const different=nodes.filter(n=>nodeDiff(d,n,good,m));
    if(different.length)nodes=different;
    else if(c!=='11-007')return [];
  }
  const ranked=nodes.map(n=>[n,m.box?similarity(m.box,n.box):1]).sort((a,b)=>b[1]-a[1]);
  return ranked.slice(0,3).filter(([n,s],i)=>i===0||c==='09-001'&&s>0).map(([n])=>at(n.ref));
}
export function appliesTo(item,d,m,hints=[]) {
  const c=m.condition;
  if(!item.edit||(item.condition!==c&&!item.aliases?.includes(c)&&
    !(c==='11-001'&&item.anchor==='document-language')))return false;
  if(documentConditions.has(c)||c==='11-001'&&item.anchor==='document-language')return true;
  if(c==='02-002'&&m.page==null)return item.edit.wideRoles&&hints.some(h=>item.edit.set===h.place.anchor);
  if(c==='02-001'&&item.anchor.startsWith('note-map:'))return true;
  if(item.page!==m.page)return false;
  if(['28-008','28-009'].includes(c))return item.object===d.c.pages[m.page-1]?.ref;
  const r=annotationConditions.has(c)?exactAnnotation(d,m):null;
  if(r){
    const n=owner(d,m.page,r);
    return [item.object,item.edit.object].some(x=>x===r||x===n?.ref);
  }
  if(hints.some(h=>item.object===h.place.object||item.edit.object===h.place.object||item.targets?.includes(h.place.object)))return true;
  if(!m.box)return true;
  return inBox(item.box,pageBox(d.c.pages[m.page-1],m.box))>.45;
}
const permissionWords=['/Tabs','/DisplayDocTitle'];
const closeParent=(a,b)=>a?.parent?.role===b?.parent?.role;
const description=(d,n,o)=>readString(d,n?.dict['/Alt'])||
  readString(d,o?.[o?.['/Subtype']==='/Widget'?'/TU':'/Contents']);
function annotationMatch(d,p,other,role=null) {
  const candidates=d.c.pages[p-1].annotations.filter(r=>{
    const o=d.c.get(r);
    return (!role||o['/Subtype']===role)&&JSON.stringify(rect(d,o))===JSON.stringify(other);
  });
  assert.equal(candidates.length,1,'Annotation nicht eindeutig');
  return candidates[0];
}
export function fontOracle(d,good,item) {
  const {edit:e}=item, base=d.c.get(e.object)['/BaseFont'];
  const find=x=>{
    const matches=Object.values(x.raw).filter(o=>o.value?.['/BaseFont']===base&&o.value['/ToUnicode']!==undefined);
    assert.equal(matches.length,1,base);
    return readEasyMap(x.c.stream(matches[0].value['/ToUnicode']),e.width);
  };
  const want=find(good);
  assert.ok(want,'Zeichentabelle fehlt im Zwilling');
  const text=e.glyphs.filter(g=>g.text===null).map(g=>{
    const hex=want.map.get(g.code);
    assert.ok(hex,base+' '+g.code);
    const value=Buffer.from(hex,'hex').swap16().toString('utf16le');
    assert.equal([...value].length,1);
    return 'U+'+value.codePointAt(0).toString(16).padStart(4,'0');
  }).join(' ');
  return {text,check(after) {
    const got=find(after);
    assert.deepEqual(got.spaces,want.spaces);
    assert.deepEqual(got.map,want.map);
  }};
}
const same=(a,b)=>assert.deepEqual(a,b);
export function oracle(d,good,item,m) {
  const additional=wideOracle(d,good,item,m);if(additional)return additional;
  const e=item.edit, c=m.condition, p=m.page;
  let n=byObject(d,item.object)??byObject(d,e.object);
  const expectedRole=e.op==='role'?e.role:e.op==='field'?'/L':optRoles[c];
  const q=peer(good,n,expectedRole);
  const want=(after,role=q?.role)=>{const a=peer(after,n,role);assert.ok(a,'Geänderte Textstelle im Ergebnis nicht eindeutig');return a;};
  const checked=(text,check)=>({text,check});
  const noText=check=>checked(null,check);
  const grid=gridOracle(d,good,n,q,e,{want,peer,tagGeom});
  if(grid)return grid;
  if(e.op==='easy-font')return fontOracle(d,good,item);
  if(e.op==='note-entry'&&e.mode==='map')
    return noText(a=>verifyUnusedMap(d,good.c.get(good.c.root['/RoleMap']),a,[e.source]));
  if(e.op==='note-form-position'){
    // Die Nachbarn des Felds in der Lesefolge müssen dieselben sein wie im Zwilling.
    const r=exactAnnotation(d,m);assert.ok(r,'Formularfeld im Fehlerdokument fehlt.');
    const shape=rect(d,d.c.get(r)), around=x=>{
      const k=owner(x,p,annotationMatch(x,p,shape,'/Widget')), row=k?.parent?.children??[], i=row.indexOf(k);
      return [k?.role,k?.parent?.role,row[i-1]&&geomKey(x,row[i-1]),row[i+1]&&geomKey(x,row[i+1])];
    };
    const intended=around(good);
    assert.equal(intended[2],geomKey(d,byObject(d,e.label)),'Im Zwilling steht das Feld nach einer anderen Beschriftung.');
    return checked(item.options[0],a=>same(around(a),intended));
  }
  if(e.op==='title'||e.mode==='xmp-title'||e.mode==='new-xmp'){
    const title=dataTitle(good);assert.ok(title,'Titel im Zwilling fehlt.');
    return checked(title,a=>same(dataTitle(a),title));
  }
  if(e.mode==='suspects')return noText(a=>assert.ok(a.c.get(a.c.catalog['/MarkInfo'])['/Suspects']!==true));
  if(e.op==='language'&&item.anchor==='document-language'){
    const lang=languageCode(good.c.lang);assert.ok(lang,'Sprache im Zwilling fehlt.');
    return checked(lang,a=>same(languageCode(a.c.lang),lang));
  }
  if(e.op==='language'){
    assert.ok(q,'Sprachstelle im Zwilling fehlt.');
    const lang=languageCode(effectiveLang(good,q));assert.ok(lang);
    return checked(lang,a=>same(languageCode(effectiveLang(a,want(a))),lang));
  }
  if(annotationConditions.has(c)){
    const page=d.c.pages[p-1], r=exactAnnotation(d,m)??(objOn(d,page,item.object)?item.object:n?.objects[0]?.object);
    assert.ok(r,'Annotation im Fehlerdokument fehlt.');
    const shape=rect(d,d.c.get(r)), type=d.c.get(r)['/Subtype'], exact=annotationMatch(good,p,shape,type);
    const goodNode=owner(good,p,exact);
    const text=description(good,goodNode,good.c.get(exact));
    return checked(text,a=>{
      const actual=annotationMatch(a,p,shape,type), an=owner(a,p,actual);
      same(an?.role,goodNode?.role);
      if(['28-004','28-005','28-012'].includes(c))same(description(a,an,a.c.get(actual)),text);
      if(['28-002','28-010','28-011'].includes(c))same(an?.parent?.role,goodNode?.parent?.role);
    });
  }
  if(e.op==='easy-entry'&&e.key==='/ViewerPreferences')
    return noText(a=>same(a.c.get(a.c.get(a.c.catalog['/ViewerPreferences'])?.[permissionWords[1]]),
      good.c.get(good.c.get(good.c.catalog['/ViewerPreferences'])?.[permissionWords[1]])));
  if(e.op==='easy-entry'&&e.key==='/Tabs')
    return noText(a=>same(a.c.get(a.c.get(a.c.pages[p-1].ref)[permissionWords[0]]),
      good.c.get(good.c.get(good.c.pages[p-1].ref)[permissionWords[0]])));
  if(e.mode==='layer-name'||e.mode==='layer-remove'){
    const opt=x=>{const oc=x.c.get(x.c.catalog['/OCProperties']);return x.c.get(e.slot==='/D'?oc['/D']:x.c.get(oc['/Configs'])[e.slot]);};
    const v=e.mode==='layer-name'?readString(good,opt(good)['/Name']):null;
    return checked(v,a=>e.mode==='layer-name'?same(readString(a,opt(a)['/Name']),v):same(opt(a)['/AS'],undefined));
  }
  if(e.mode==='file-name'){
    const get=x=>Object.values(x.raw).find(o=>o.value?.['/Type']==='/Filespec'&&readString(x,o.value[e.key])===e.value)?.value;
    assert.ok(get(good));
    return noText(a=>assert.ok(get(a),'Der Anhang hat im Ergebnis nicht beide Namen.'));
  }
  if(e.op==='map'){
    const to=good.c.get(good.c.root['/RoleMap']);
    if(!e.set)return noText(a=>{
      if(item.condition==='02-003'){
        verifyUnusedMap(d,to,a,e.remove);
      }else e.remove.forEach(k=>same(a.c.get(a.c.root['/RoleMap'])?.[k],to?.[k]));
    });
    const src=d.c.nodes.find(n=>n.rawRole===e.set||d.c.get(d.c.root['/RoleMap'])?.[n.rawRole]===e.set);
    const target=peer(good,src);assert.ok(target);
    const role={'/P':'Absatz','/Span':'Textteil','/BlockQuote':'Zitat','/Sect':'Abschnitt'}[target.role]??'Überschrift '+headingLevel(target.role);
    return checked(role,a=>same(wantAt(a,src,target.role).role,target.role));
  }
  if(e.op==='table'){
    const cells=e.cells.map(r=>byObject(d,r));
    const twins=cells.map(k=>peer(good,k,'/TH'));
    assert.ok(twins.every(Boolean));
    return noText(a=>cells.forEach((k,i)=>same(scope(a,wantAt(a,k,'/TH')),scope(good,twins[i]))));
  }
  if(e.op==='order'){
    const children=e.refs.map(r=>byObject(d,r)), peers=children.map(n=>peer(good,n,n.role));
    assert.ok(peers.every(Boolean)&&peers.every(n=>n.parent===peers[0].parent));
    const order=peers.map((_,i)=>i).sort((a,b)=>peers[a].parent.children.indexOf(peers[a])-peers[b].parent.children.indexOf(peers[b]));
    assert.ok(order.some((v,i)=>i!==v));
    return {order,check(a){
      const actual=children.map(x=>wantAt(a,x,x.role));
      assert.ok(actual.every(x=>x.parent===actual[0].parent));
      same(order,actual.map((_,i)=>i).sort((i,j)=>actual[i].parent.children.indexOf(actual[i])-actual[j].parent.children.indexOf(actual[j])));
    }};
  }
  if(e.mode==='artifact'){
    const mark=d.c.pages[p-1].marks.find(x=>x.object===item.object), i=d.c.pages[p-1].marks.indexOf(mark);
    assert.ok(i>=0);return noText(a=>same(a.c.pages[p-1].marks[i]?.props?.['/Subtype'],e.value));
  }
  if(e.mode==='wrap'){
    const children=e.kids.map(r=>byObject(d,r));
    const peers=children.map(x=>peer(good,x,x.role));assert.ok(peers.every(Boolean));
    assert.ok(peers.every(k=>k.parent===peers[0].parent&&k.parent?.role===e.role));
    return noText(a=>{
      const childrenAfter=children.map(x=>wantAt(a,x,x.role));
      assert.ok(childrenAfter.every(x=>x.parent===childrenAfter[0].parent&&x.parent?.role===e.role));
      same(childrenAfter[0].parent.children.map(x=>geomKey(a,x)),peers[0].parent.children.map(x=>geomKey(good,x)));
    });
  }
  if(e.mode==='list-item'){
    const target=peer(good,n,'/LI');assert.ok(target);
    return noText(a=>same(wantAt(a,n,'/LI').children.map(x=>[x.role,tagGeom(x)]),target.children.map(x=>[x.role,tagGeom(x)])));
  }
  if(e.mode==='prose'){
    const cells=e.kids.map(r=>byObject(d,r)), twins=cells.map(x=>peer(good,x,'/P'));assert.ok(twins.every(Boolean));
    return noText(a=>cells.forEach((x,i)=>assert.ok(closeParent(wantAt(a,x,'/P'),twins[i]))));
  }
  if(e.mode==='prose-children'){
    const nodes=e.kids.map(r=>byObject(d,r)), twins=nodes.map(x=>peer(good,x,'/P'));assert.ok(twins.every(Boolean));
    return noText(a=>{
      const fixed=nodes.map(x=>wantAt(a,x,'/P'));
      assert.ok(fixed.every((x,i)=>closeParent(x,twins[i])&&x.parent===fixed[0].parent));
      assert.ok(fixed[0].parent.children.indexOf(fixed[0])<fixed[1].parent.children.indexOf(fixed[1]));
    });
  }
  if(e.op==='list') {
    const rows=e.rows.map(r=>byObject(d,r.object)), twins=rows.map(x=>peer(good,x,'/LI'));assert.ok(twins.every(Boolean));
    return noText(a=>rows.forEach((x,i)=>same(wantAt(a,x,'/LI').children.map(k=>[k.role,tagGeom(k)]),twins[i].children.map(k=>[k.role,tagGeom(k)]))));
  }
  if(e.op==='decor')return noText(a=>assert.ok(!peer(a,n,n.role)));
  assert.ok(q,'Keine geometrisch gleiche Einzelstelle im Zwilling.');
  if(e.op==='heading')return checked(String(headingLevel(q.role)),a=>same(want(a).role,q.role));
  if(e.mode==='choose-role'){
    const r=interoperableRole(good,q);
    const text={'/P':'Absatz','/Span':'Textteil','/BlockQuote':'Zitat','/Sect':'Abschnitt'}[r]??'Überschrift '+headingLevel(r);
    return checked(text,a=>same(want(a,r).role,r));
  }
  if(e.op==='cell'||e.mode==='scope')return checked(Object.keys(scopes).find(k=>scopes[k]===scope(good,q)),
    a=>same(scope(a,want(a)),scope(good,q)));
  if(e.op==='field')return noText(a=>same(number(a,want(a)),number(good,q)));
  if(e.op==='note-id')return checked(idOf(good,q),a=>same(idOf(a,want(a)),idOf(good,q)));
  if(e.mode==='note-role'){
    const intended=idOf(good,q);
    return checked(intended,a=>{
      const v=want(a,'/Note'), id=idOf(a,v);assert.ok(id&&id===intended&&a.c.nodes.filter(n=>idOf(a,n)===id).length===1);
    });
  }
  if(['formula','description'].includes(e.op)||['formula-role','fig-alt','fig-role'].includes(e.mode)){
    const text=readString(good,q.dict['/Alt']);assert.ok(text);
    return checked(text,a=>{
      const k=want(a);same(readString(a,k.dict['/Alt']),text);same(k.dict['/ActualText'],q.dict['/ActualText']);
    });
  }
  return noText(a=>{
    const k=want(a);same(k.role,q.role);assert.ok(closeParent(k,q),'Falsche Position der Lesekennzeichnung');
  });
}
function wantAt(d,n,role){const p=peer(d,n,role);assert.ok(p,'Kein eindeutiges Tag an derselben Stelle');return p;}
