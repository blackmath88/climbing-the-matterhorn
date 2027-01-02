import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {qjson} from '../pdf-guide/upstream/reader.mjs';
import {proveTree, streamBytes} from './page-proof.mjs';
import {editStream, parseStream, proveStream} from './page-stream.mjs';

const bytes=s=>Buffer.from(s,'latin1');
const original='/P <</MCID 0>> BDC\nBT /F1 14 Tf 1 0 0 1 30 55 Tm [(a) -30 (bc)] TJ ET\n0 g 900 900 4 4 re f\nEMC';
const mutations=[
  ['Zeichen verschoben',x=>x.replace('30 55 Tm','31 55 Tm')],
  ['Befehl fehlt',x=>x.replace(' re f',' re')],
  ['Farbe ausserhalb der Seite',x=>x.replace('0 g','1 g')],
  ['Andere Zeichen',x=>x.replace('(bc)','(bd)')],
  ['Abstand geändert',x=>x.replace('-30','-31')],
  ['Schriftgrösse geändert',x=>x.replace('14 Tf','15 Tf')],
  ['Andere Schrift',x=>x.replace('/F1','/F2')],
  ['Anderer Pfad',x=>x.replace('4 4 re','4 5 re')],
  ['Zusätzliche Füllung',x=>x.replace(' re f',' re f f')],
  ['Anderer Textbefehl',x=>x.replace(' TJ',' Tj')],
  ['Verlorener Textblock',x=>x.replace(' ET','')],
  ['Markierung kreuzt BT',x=>x.replace(' TJ',' EMC TJ').replace(/EMC$/,'')],
  ['Markierung kreuzt ET',x=>x.replace(' Tf',' Tf /Span BMC').replace(' re f',' re f EMC')],
  ['Markierung offen',x=>x.replace(/EMC$/,'')],
  ['Überzähliges EMC',x=>x+' EMC'],
  ['Optionale Ebene',x=>x.replace('/P <<','/OC <<')],
  ['Benannte Eigenschaft',x=>x.replace('<</MCID 0>>','/Andere')],
  ['Verdecktes Bild',x=>x.replace('0 g','BI /W 1 ID x EI 0 g')],
  ['Kommentar verschluckt Befehl',x=>x.replace('0 g','%0 g')],
];
for(const [name,bad] of mutations)assert.throws(()=>proveStream(bytes(original),bytes(bad(original))),undefined,name);
const makeTree=duplicate=>{
  const m={scope:'pg',mcid:0,events:[]}, n={ref:'element',dict:{'/P':'wurzel'},marks:[m],items:[m]};
  m.node=n;
  return {c:{root:{},issues:[],pages:[{ref:'pg'}],nodes:[n],marks:[m,...(duplicate?[{...m}]:[])],objects:[],
    get:r=>r==='pg'?{'/StructParents':0}:r,parentTree:new Map([[0,['element']]]),catalog:{'/StructTreeRoot':'wurzel'}}};
};
proveTree(makeTree(false));
assert.throws(()=>proveTree(makeTree(true)),/mehrfach/);
const stale=makeTree(false);stale.c.parentTree.set(0,['element','element']);
assert.throws(()=>proveTree(stale),/verwaiste/);
const duplicatedKid=makeTree(false);
duplicatedKid.c.marks[0].node.items.push(duplicatedKid.c.marks[0]);
assert.throws(()=>proveTree(duplicatedKid),/genau einen/);
const patched=editStream(bytes(original),[{kind:'change',at:0,mark:{tag:'/Artifact',props:{'/Type':'/Layout'}}}]);
assert.match(patched.bytes.toString(),/Artifact/);
const plain=bytes('BT /F1 12 Tf /P <</MCID 0>> BDC [(a) -34 (bc)] TJ 2 3 Td (z) Tj EMC ET');
const split=editStream(plain,[{kind:'split',at:2,before:3,text:{part:2,byte:1},
  left:{tag:'/Lbl',props:{'/MCID':0}},right:{tag:'/LBody',props:{'/MCID':1}}}],{fontAt:()=>1});
assert.match(split.bytes.toString(),/\[<61> -34 <62>\] TJ\nEMC\n\/LBody .*\n\[<63>\] TJ/);
assert.throws(()=>proveStream(plain,split.bytes,split.splits,{fontAt:()=>2}),/geändert/);
assert.throws(()=>proveStream(plain,bytes(split.bytes.toString().replace('<63>','<64>')),split.splits,{fontAt:()=>1}),/geändert/);
const framed=bytes('/P <</MCID 0>> BDC q BT /F1 12 Tf (1. Hello) Tj ET Q EMC');
const reframe=editStream(framed,[{kind:'split',at:0,before:4,text:{part:0,byte:2},reframe:{from:4,until:5},
  left:{tag:'/Lbl',props:{'/MCID':0}},right:{tag:'/LBody',props:{'/MCID':1}}}],{fontAt:()=>1});
assert.match(reframe.bytes.toString(),/BT .*Tf \/Lbl .*BDC\n<312e> Tj\nEMC\n\/LBody .*BDC\n<2048656c6c6f> Tj EMC\nET/);
const added=editStream(bytes('0 g % Vorsicht: (EMC)\n1 2 m 3 4 l S\n'),[
  {kind:'add',from:1,through:3,mark:{tag:'/Artifact'}}]);
const removed=editStream(added.bytes,[{kind:'remove',at:1}]);
assert.match(added.bytes.toString(),/\/Artifact BMC/);
assert.match(removed.bytes.toString(),/% Vorsicht: \(EMC\)/);
proveStream(bytes('0 g\n1 2 m 3 4 l S'),removed.bytes);
assert.deepEqual(Buffer.concat(parseStream(bytes('%\xff\r\n BI %\xff unsafe suffix'),{opaque:true}).segments),
  bytes('%\xff\r\n BI %\xff unsafe suffix')); // the image is only preserved, never editable
console.log('Angriffstests: '+(mutations.length+5)+' abgewehrt.');

const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const files=execFileSync('git',['ls-files','-z','*.pdf'],{cwd:root}).toString().split('\0').filter(Boolean).map(f=>join(root,f));
function pdfs(dir){
  return readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
    const p=join(dir,e.name);return e.isDirectory()?pdfs(p):e.isFile()&&e.name.endsWith('.pdf')?[p]:[];
  });
}
for(const arg of process.argv.slice(2))if(existsSync(arg))files.push(...pdfs(arg));
let count=0,pages=0, opaque=0;
const refused=[];
for(const file of files)try{
  assert.equal(readFileSync(file, {flag:'r'}).subarray(0,5).toString(),'%PDF-');
  const data=qjson(file);
  for(const p of data.pages){
    pages++;
    for(const r of p.contents){
      const b=streamBytes(data.qpdf[1],r);
      const out=parseStream(b,{opaque:true});
      assert.deepEqual(Buffer.concat(out.segments),b);
      assert.deepEqual(editStream(b,[]).bytes,b);
      count++;if(out.ops.some(o=>o.opaque))opaque++;
    }
  }
}catch(e){refused.push({file,message:e.message});}
console.log(JSON.stringify({files:files.length,pages,streams:count,opaque,refused},null,2));
// Ein Befehl, der über zwei Seitenströme geht, wird nicht bearbeitet. Das ist eine sichere Ablehnung.
if(refused.some(r=>!r.file.endsWith('geteilte-inhaltsstroeme.pdf')))process.exitCode=1;
