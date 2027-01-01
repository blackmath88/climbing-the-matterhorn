import {test} from 'node:test';
import assert from 'node:assert/strict';
import {outline} from '../outline.mjs';

test('Kurzfassung: behält Rollen, Anker, Sprache und Dekorationsart, lässt Rahmen und Ziele weg',()=>{
  const text=outline({packetId:'p',page:3,title:'Titel',titleAnchor:'a1',language:'de-CH',questions:{},
    tree:[{kind:'tag',role:'/H2',originalRole:'/Zwischentitel',language:'fr-CH',anchor:'a2',box:[0,0,1,1],attributes:{resolved:[{'/O':'/Table','/Scope':'/Row'}]},
      items:[{kind:'content',text:'Bonjour',anchor:'a3',language:'fr-CH',objects:['path','path']}]}],
    artifacts:[{text:'Seite 3',anchor:'a4',attributes:{'/Type':'/Pagination','/Subtype':'/Footer'},objects:[]}],
    annotations:[{text:'',attributes:{'/Subtype':'/Link','/Dest':[{'/Kids':['tief']}],'/Contents':'Zur Karte'}}]});
  for(const part of ['H2 (in der Datei: Zwischentitel) [a2] (Sprache fr-CH)','"Scope":"/Row"','"Bonjour" [a3] + 2× Zeichnung','"Type":"/Pagination"','Zur Karte']) assert.ok(text.includes(part),part);
  assert.ok(!/Dest|box|Kids/.test(text));
});
