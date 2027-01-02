// Test-only checks for repairs whose expected structures are new in step five.
import assert from 'node:assert/strict';
import {nodeText} from './finding-repairs.mjs';
import {readString} from './language.mjs';
import {wideRoleAnswer} from './wide-roles.mjs';

const mark=/^(?:[•◦▪‣–-]|\(?[1-9]\d{0,6}[.)])(?=\s|$)/u;
export function wideMapHint(d,good,m){
  if(m.condition!=='02-002'||m.page!=null)return null;
  const c=d.c, raw=c.root?.['/RoleMap'], map=c.get(raw), intended=good.c.get(good.c.root?.['/RoleMap']);
  const changed=Object.keys(map??{}).filter(k=>c.get(map[k])!==good.c.get(intended?.[k])&&d.c.nodes.some(n=>n.rawRole===k&&n.page&&n.box));
  if(changed.length!==1)return [];
  const [role]=changed,p=c.nodes.find(n=>n.rawRole===role&&n.page&&n.box);
  const object=typeof raw==='string'&&/^\d+ \d+ R$/.test(raw)?raw:c.catalog['/StructTreeRoot'];
  return [{condition:m.condition,page:p.page,place:{object,anchor:role,box:null}}];
}
export const wideListHint=n=>n.role==='/LBody'&&n.parent?.role==='/LI'&&n.parent.children.length===1&&
  mark.test(nodeText(n));
export function wideOracle(d,good,item,m){
  if(item.edit.op==='map'&&item.edit.wideRoles){
    const key=item.edit.set, expected=good.c.get(good.c.root['/RoleMap']);
    const before=d.c.get(d.c.root['/RoleMap']), target=good.c.get(expected?.[key]);
    const text=wideRoleAnswer(target);
    assert.ok(text&&item.options?.includes(text),'Die ursprüngliche Rolle steht nicht eindeutig zur Auswahl.');
    return {text,check(after){
      const current=after.c.get(after.c.root['/RoleMap']);
      assert.deepEqual(Object.keys(current).sort(),Object.keys(before).sort());
      for(const role of Object.keys(before))
        assert.equal(after.c.get(current[role]),role===key?target:d.c.get(before[role]));
      assert.ok(after.c.nodes.filter(n=>n.rawRole===key).every(n=>n.role===target));
    }};
  }
  if(item.edit.op==='grid-placement'&&item.edit.mode==='figure-pair'){
    const shape=n=>[n.page,n.role,n.box,nodeText(n)];
    const keys=item.edit.parts.map(r=>shape(d.c.nodes.find(n=>n.ref===r))).map(x=>JSON.stringify(x));
    const place=doc=>{
      const nodes=keys.map(key=>{
        const found=doc.c.nodes.filter(n=>JSON.stringify(shape(n))===key);
        assert.equal(found.length,1,'Abbildung oder Legende ist im Vergleich nicht eindeutig.');
        return found[0];
      });
      const parent=nodes[0].parent, ks=parent?.children??[], i=ks.indexOf(nodes[0]);
      assert.ok(i>=0&&ks[i+1]===nodes[1],'Abbildung und Legende stehen nicht unmittelbar zusammen.');
      return [parent.role,ks[i-1]&&shape(ks[i-1]),ks[i+2]&&shape(ks[i+2])];
    };
    const original=place(good);
    return {text:null,check(after){assert.deepEqual(place(after),original);}};
  }
  if(['grid-note-id','grid-print-field'].includes(item.edit.op)){
    const source=d.c.nodes.find(n=>n.ref===item.edit.object);
    assert.ok(source);
    const find=x=>{
      const hits=x.c.nodes.filter(n=>n.role===source.role&&n.page===m.page&&nodeText(n)===nodeText(source));
      assert.equal(hits.length,1,'Die Textstelle ist im Vergleich nicht eindeutig.');
      return hits[0];
    };
    const one=find(good);
    if(item.edit.op==='grid-note-id'){
      const id=readString(good,one.dict['/ID']);assert.ok(id);
      return {text:id,check(after){
        const n=find(after);
        assert.equal(readString(after,n.dict['/ID']),id);
        assert.deepEqual(after.c.nodes.filter(k=>readString(after,k.dict['/ID'])===id),[n]);
      }};
    }
    const attr=(x,n)=>x.c.attributes(n).find(a=>a['/O']==='/PrintField');
    const want=attr(good,one);
    assert.ok(want&&readString(good,want['/Desc']));
    const text=readString(good,want['/Desc']);
    return {text,check(after){
      const a=attr(after,find(after));
      assert.equal(a?.['/Role'],want['/Role']);
      assert.equal(readString(after,a?.['/Desc']),text);
    }};
  }
  if(item.edit.op!=='page-wide-list-item')return null;
  const source=d.c.nodes.find(n=>n.ref===item.edit.li);
  const label=n=>nText(n.children[0]);
  function nText(n){return n?nodeText(n).replace(/\s+/gu,' ').trim():'';}
  const match=(doc,page,text)=>doc.c.nodes.filter(n=>n.role==='/LI'&&n.parent?.role==='/L'&&
    n.page===page&&nText(n)===text&&n.children.length===2);
  const goodNodes=match(good,m.page,nText(source));
  assert.equal(goodNodes.length,1,'Kein einzelner Listenpunkt mit diesem Wortlaut im Zwilling.');
  const expected=goodNodes[0], wanted=expected.children.map(n=>[n.role,nText(n)]);
  const context=n=>{
    const peers=n.parent.children,i=peers.indexOf(n);
    return [label(n),nText(peers[i-1]),nText(peers[i+1])];
  };
  return {text:null,check(after){
    const actual=match(after,m.page,nText(source));
    assert.equal(actual.length,1);
    assert.deepEqual(actual[0].children.map(n=>[n.role,nText(n)]),wanted);
    assert.deepEqual(context(actual[0]),context(expected));
  }};
}
