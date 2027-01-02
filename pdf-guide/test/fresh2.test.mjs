// Fehler, die erst die zweite unbekannte Prüfung gezeigt hat.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,readdirSync,realpathSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {check} from '../../pdf-last-rules/check.mjs';
import {read} from '../reader.mjs';
import {makePackets} from '../packets.mjs';
import {outline} from '../outline.mjs';

test('Zweite unbekannte Prüfung: behobene Regeln und gezeigte Belege',()=>{
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'guide-fresh2-')));
  try {
    execFileSync(process.execPath,[new URL('../../pdf-tests-fresh2/generate.mjs',import.meta.url).pathname,dir],{stdio:'ignore'});
    const files=readdirSync(dir,{recursive:true}), at=id=>join(dir,files.find(f=>f.endsWith(id+'.pdf')));
    const found=id=>check(readFileSync(at(id))).findings.map(f=>f.condition);
    assert.deepEqual(found('vcj3vszu'),[],'Druckmarke mit innen markierter Zeichnung ist korrekt');
    assert.deepEqual(found('km7bxh66'),[],'Breite eines nie gezeigten Zeichens ist kein Fehler');
    assert.deepEqual(found('tcswm6pq'),['17-002'],'Leere Beschreibung einer Formel');
    const page=(id,n)=>{const {document:d}=read(at(id));return makePackets(d,d.pages.map(()=>''),readFileSync(at(id)))[n-1];};
    const button=page('vjffc59u',2);
    assert.ok(button.questions['28-013']);
    assert.match(outline(button),/Widget IsMap=true/);
    assert.match(outline(page('btp3thhu',2)),/eingebaute Bewegung \(nicht abgespielt\): .*<animate /);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
