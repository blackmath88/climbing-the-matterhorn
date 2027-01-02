// Test-only checks for Schritt 4B. Never imported by the repair commands.
import assert from 'node:assert/strict';
import {readString} from './language.mjs';
import {unchangedContent} from './grid-compare.mjs';

const same=(a,b)=>assert.deepEqual(a,b);
const headers=(d,n)=>d.c.get(d.c.attributes(n).find(a=>a['/O']==='/Table')?.['/Headers'])?.map(x=>readString(d,x));
export function gridNodeDiff(d,n,good,q,m,peer,inBox){
  if(m.condition==='15-005')return !headers(d,n)&&Boolean(headers(good,q)?.length);
  if(m.condition==='13-008')return !readString(d,n.dict['/ActualText'])&&Boolean(readString(good,q.dict['/ActualText']));
  if(m.condition!=='09-001')return undefined;
  if(!n.parent||!q.parent||q.role!==n.role||n.parent.role!==q.parent.role)return false;
  const before=n.parent.children.indexOf(n), after=q.parent.children.indexOf(q);
  return n.parent.children.some((other,i)=>{
    if(i===before||other.page!==m.page||m.box&&inBox(other.box,m.box)<=.4)return false;
    const mate=peer(good,other,other.role);
    return mate?.parent===q.parent&&(i<before)!==(q.parent.children.indexOf(mate)<after);
  });
}
export function gridHintNodes(c,nodes,diff){
  if(c==='13-008'||c==='15-005')return nodes.filter(n=>n.role===(c==='13-008'?'/Figure':'/TD')&&diff(n));
  if(c==='09-004'){
    const bad=nodes.filter(n=>n.role==='/TD'&&['/Table','/TBody'].includes(n.parent?.role)&&diff(n));
    if(bad.length)return bad;
  }
  return nodes;
}
export function verifyUnusedMap(d,twin,result,keys){
  for(const k of keys){
    const now=result.c.get(result.c.root['/RoleMap'])?.[k];
    // Entfernen ist richtig, wenn den Eintrag nichts verwendet. Sonst muss er dem Zwilling entsprechen.
    if(now===undefined)assert.ok(!d.c.nodes.some(n=>n.rawRole===k)&&!d.c.marks.some(m=>m.tag===k),'Die entfernte Zuordnung wird verwendet.');
    else same(now,twin?.[k]);
  }
  const rest=x=>Object.fromEntries(Object.entries(x.c.get(x.c.root['/RoleMap'])??{})
    .filter(([k])=>!keys.includes(k)).map(([k,v])=>[k,x.c.get(v)]));
  same(rest(result),rest(d));
  same(unchangedContent(d,result),null);
}
export function gridOracle(d,good,n,q,e,{want,peer,tagGeom}){
  const noText=check=>({text:null,check});
  if(e.op==='grid-table'){
    assert.ok(q);
    if(e.mode==='headers'){
      const intended=headers(good,q);assert.ok(intended?.length);
      return noText(a=>same(headers(a,want(a,'/TD')),intended));
    }
    return noText(a=>{
      const fixed=want(a,'/TD');
      same(fixed.parent?.role,q.parent?.role);
      same(fixed.parent.children.map(tagGeom),q.parent.children.map(tagGeom));
      same(fixed.parent.parent.children.map(tagGeom),q.parent.parent.children.map(tagGeom));
    });
  }
  if(e.op==='grid-layout'){
    const target=peer(good,n,'/Div');assert.ok(target);
    return noText(a=>{
      const actual=want(a,'/Div');
      same(actual.children.map(k=>[k.role,tagGeom(k)]),target.children.map(k=>[k.role,tagGeom(k)]));
      same(actual.parent?.role,target.parent?.role);
    });
  }
  if(e.op==='grid-actual'){
    assert.ok(q);
    const text=readString(good,q.dict['/ActualText']);assert.ok(text);
    return {text,check(a){
      const fixed=want(a);
      same(readString(a,fixed.dict['/ActualText']),text);
      same(readString(a,fixed.dict['/Alt']),readString(good,q.dict['/Alt']));
    }};
  }
  if(e.op==='grid-form'){
    const key=k=>JSON.stringify([k.page,k.events.map(z=>[z.kind,z.box,z.paint,z.color])]);
    const old=d.c.marks.filter(k=>k.scope===e.object), slots=old.map(key).sort();
    assert.ok(old.length>1);
    const match=x=>x.c.marks.filter(k=>x.c.formUses.has(k.scope)&&slots.includes(key(k)));
    const check=x=>{
      const marks=match(x);
      same(marks.map(key).sort(),slots);
      assert.ok(marks.every(k=>k.artifact&&k.mcid===null));
    };
    check(good);
    return {text:'Als Schmuck kennzeichnen',check};
  }
  return null;
}
