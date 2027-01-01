import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moreRules,checkMore} from '../more-rules.mjs';
import {withCorpus,auditRules} from './more-corpus.mjs';

test('Dateiregeln: alle Kontroll-PDFs ohne neuen Alarm, je zwei Treffer für die drei Bedingungen',()=>{
  const result=withCorpus(auditRules);
  assert.deepEqual(result.alarms,[]);
  assert.equal(result.coverage.reduce((n,x)=>n+x.correct,0),473);
  assert.ok(result.unreadable.every(f=>!f.correct));
  for(const id of Object.keys(moreRules)) assert.deepEqual(result.totals[id],{found:2,broken:2});
  for(const id of ['14-005','28-013']) assert.deepEqual(result.totals[id],{found:0,broken:2});
});

test('Mehrdeutige Listenattribute und unbeschriftete Artefakte melden keinen Verstoß',()=>{
  const tag={role:'/L',children:[],items:[],object:'l',dict:{'/C':'/Unbekannt'}};
  const result=checkMore({nodes:[tag],pages:[],get:x=>x,root:{},attributes:()=>[]});
  assert.deepEqual(result.findings,[]);
  assert.deepEqual(result.abstained.map(x=>x.condition),['16-002']);
});
