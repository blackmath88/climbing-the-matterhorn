import test from 'node:test';
import assert from 'node:assert/strict';
import {checkCandidate,run,textOwners} from './heading-check.mjs';

test('looks up frozen visible labels, not the benchmark key',()=>{
  const output = run();
  assert.deepEqual(output.counts,{candidate_missing_heading:3,heading_tag_present:3,excluded:1,needs_review:0});
  assert.deepEqual(output.findings.filter(x=>x.result==='candidate_missing_heading').map(x=>x.text).sort(),
    ['Abendschalter','Request a fee review','Séance calme'].sort());
  for (const item of output.findings.filter(x=>x.result==='candidate_missing_heading'))
    assert.equal(item.evidence.role,'/P');
});

test('resolves custom headings and attached span text',()=>{
  const owners=textOwners('Role map: {"/TitleTwo":"/H2"}\n/Document\n  /TitleTwo\n    /Span\n      Content {"text":"﻿Next steps"}\n');
  const result=checkCandidate({text:'Next steps',answer:'heading'},owners);
  assert.equal(result.result,'heading_tag_present');
  assert.deepEqual(result.evidence,{rawRole:'/TitleTwo',role:'/H2',line:3});
});

test('abstains for missing, ambiguous or uncertain matches and excludes emphasis',()=>{
  const owners=textOwners('/P\n  Content {"text":"Repeated"}\n/H2\n  Content {"text":"Repeated"}\nArtifact {"text":"Absent"}\n');
  for (const text of ['Repeated','Absent']) assert.equal(checkCandidate({text,answer:'heading'},owners).result,'needs_review');
  assert.equal(checkCandidate({text:'Repeated',answer:'unsure'},owners).result,'needs_review');
  assert.equal(checkCandidate({text:'Repeated',answer:'not_heading'},owners).result,'excluded');
  assert.throws(()=>checkCandidate({text:'Repeated',answer:'guess'},owners),/Invalid candidate/);
});
