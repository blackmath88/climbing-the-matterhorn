import { document } from './writer.mjs';
function assembly(role, children, {mapped=false, content=false, indirect=false}={}) {
  return document(c => {
    const {w}=c;
    if (mapped) c.rootExtras='/RoleMap << /Shell /'+role+' /Base /RB /Gloss /RT /Brace /RP /Break /WP /Textlet /WT >>';
    const par=c.addElem(mapped?'Shell':role), kids=children.map(n=>w.ref(c.addElem(n,par)));
    if (content) kids.push('0');
    const a='['+kids.join(' ')+']';
    w.set(par,'<< /S /'+(mapped?'Shell':role)+' /P '+w.ref(c.doc)+' /K '+(indirect?w.ref(w.add(a)):a)+' >>');
    if (content) {
      c.pageExtras='/StructParents 0';
      c.pageContent='/Span <</MCID 0>> BDC 1 1 2 2 re f EMC';
      c.rootExtras+=' /ParentTree << /Nums [0 ['+w.ref(par)+']] >>';
    }
    c.children.push(par);
  });
}
function formula(mapped,props) {
  return document(c=>{
    if (mapped) c.rootExtras='/RoleMap << /Equation /Expression /Expression /Formula >>';
    c.children.push(c.addElem(mapped?'Equation':'Formula',c.doc,props(c.w)));
  });
}
export const fixtures = [
  ['09-007','mapped-bracket-group',false,assembly('Ruby',['Base','Brace','Gloss','Brace'],{mapped:true,indirect:true})],
  ['09-007','indirect-unbracketed',false,assembly('Ruby',['RB','RT'],{indirect:true})],
  ['09-007','annotation-before-base',true,assembly('Ruby',['RT','RB'],{indirect:true})],
  ['09-007','extra-marked-content-child',true,assembly('Ruby',['RB','RT'],{content:true})],
  ['09-008','ungrouped-marked-content',false,assembly('Warichu',[],{content:true})],
  ['09-008','mapped-indirect-group',false,assembly('Warichu',['Break','Textlet','Break'],{mapped:true,indirect:true})],
  ['09-008','punctuation-out-of-order',true,assembly('Warichu',['WP','WP','WT'],{indirect:true})],
  ['09-008','extra-marked-content-child',true,assembly('Warichu',['WP','WT','WP'],{content:true})],
  ['17-002','mapped-indirect-utf16-alt',false,formula(true,w=>'/Alt '+w.ref(w.add('<FEFF0061002B0062>')))],
  ['17-002','escaped-alt-key',false,formula(false,()=>'/A#6Ct (a plus b)')],
  ['17-002','mapped-alt-null',true,formula(true,w=>'/Alt '+w.ref(w.add('null')))],
  ['17-002','alt-only-in-attribute-dictionary',true,formula(false,()=>'/A << /O /Layout /Alt (a plus b) >>')],
];
