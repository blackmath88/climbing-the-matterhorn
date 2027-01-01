import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateAnswer} from '../packets.mjs';

const packet={packetId:'p',page:2,titleAnchor:null,anchors:{a1:{quotes:['/P'],box:null,object:'1 0 R'},a2:{quotes:['Abbildung 2: Zielpfad'],box:null,object:'2 0 R'},a3:{quotes:['/P'],box:null,object:'3 0 R'}},
  tree:[{kind:'tag',anchor:'a1',items:[{kind:'content',anchor:'a2',text:'Abbildung 2: Zielpfad'}]},{kind:'tag',anchor:'a3',items:[{kind:'content',anchor:null,text:'Anderer Absatz'}]}]};
const ask=(place,evidence)=>validateAnswer(packet,{packetId:'p',findings:[{condition:'13-003',place,evidence,certainty:'sure'}]}).findings.length;
test('Zitat aus dem genannten Element zählt, Zitate von anderswo und erfundene nicht',()=>{
  assert.equal(ask('a1','Abbildung 2'),1);
  assert.equal(ask('a3','Abbildung 2'),0);
  assert.equal(ask('a1','Abbildung 3'),0);
  assert.equal(ask('a9','Abbildung 2'),0);
});
