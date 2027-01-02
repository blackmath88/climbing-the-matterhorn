import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chmodSync, copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync, statSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {isDeepStrictEqual} from 'node:util';
import {qjson, readJSON} from '../pdf-guide/upstream/reader.mjs';
import {check} from '../pdf-last-rules/check.mjs';
import {localToolEnv} from '../pdf-guide/providers.mjs';

export const hash = data => createHash('sha256').update(data).digest('hex');
export const ref = x => typeof x === 'string' && /^\d+ \d+ R$/.test(x);
export const dict = x => x && typeof x === 'object' && !Array.isArray(x);
export const list = x => x == null ? [] : Array.isArray(x) ? x : [x];
export const json = x => JSON.stringify(x, null, 2) + '\n';
export const fail = message => { throw Error(message); };
export function tool(name, args, refusal) {
  try {
    return execFileSync(name,args,{timeout:120_000,maxBuffer:160*1024*1024,
      env:localToolEnv(),stdio:['ignore','pipe','pipe']});
  } catch (e) {
    if (e.code === 'ENOENT') fail(name+' fehlt.');
    fail(refusal);
  }
}
export function inTemp(parent, run) {
  const tmp = mkdtempSync(join(parent ?? tmpdir(),'.pdf-repair-'));
  try { return run(tmp); } finally { rmSync(tmp,{recursive:true,force:true}); }
}
export function snapshot(source, tmp) {
  const input = join(tmp,'eingabe.pdf');
  const st = statSync(source);
  if (!st.isFile() || st.size > 96*1024*1024) fail('Die Eingabe muss eine PDF-Datei unter 96 MiB sein.');
  copyFileSync(source,input);
  return input;
}
export function inspect(file, screen = true) {
  if (screen) {
    const enc = tool('qpdf',['--show-encryption',file],'Die Datei ist verschlüsselt, beschädigt oder keine PDF.');
    if (enc.toString().trim() !== 'File is not encrypted') fail('Die PDF ist verschlüsselt.');
    tool('qpdf',['--check',file],'qpdf meldet einen Schaden oder eine Warnung. Keine Reparatur.');
  }
  const rawJSON = qjson(file), raw = rawJSON.qpdf[1];
  if (screen) {
    const scan = (x, depth = 0) => {
      if (depth > 100) fail('Die Datei ist zu stark verschachtelt.');
      if (Array.isArray(x)) { x.forEach(v=>scan(v,depth+1)); return; }
      if (!dict(x)) return;
      if (['/Sig','/DocTimeStamp'].includes(x['/Type']) || '/Sig' === x['/FT'] ||
          ['/ByteRange','/Perms','/DocMDP','/UR3'].some(k=>Object.hasOwn(x,k)))
        fail('Die PDF enthält eine Signatur oder ein Unterschriftsfeld. Keine Reparatur.');
      Object.values(x).forEach(v=>scan(v,depth+1));
    };
    for (const e of Object.values(raw)) scan(e.value ?? e.stream?.dict);
  }
  const bytes = readFileSync(file);
  const c = readJSON(rawJSON), fileChecks = check(bytes);
  return {file,rawJSON,raw,c,fileChecks,pdfHash:hash(bytes)};
}

// Compare the reachable PDF graph, preserving reference sharing and stream data, but
// ignoring qpdf's object numbering and its regenerated cross-reference and file ID.
export function graph(raw, roots) {
  const seen = new Map(), objects = [];
  function walk(x, depth = 0) {
    if (depth > 400) fail('Die Dateiverweise sind zu stark verschachtelt.');
    if (ref(x)) {
      if (!seen.has(x)) {
        const i = objects.length;
        seen.set(x,i);
        objects.push(null);
        const o = raw['obj:'+x];
        if (!o) fail('Ein Verweis zeigt auf fehlende Daten.');
        objects[i] = walk(o,depth+1);
      }
      return {verweis:seen.get(x)};
    }
    if (Array.isArray(x)) return x.map(v=>walk(v,depth+1));
    if (dict(x)) return Object.fromEntries(Object.keys(x).sort().map(k=>[k,walk(x[k],depth+1)]));
    return x;
  }
  return [walk(roots),objects];
}
export function pageData(d, raw=d.raw) {
  return graph(raw,d.rawJSON.pages.map(p=>p.object));
}
export const documentData = raw => graph(raw,Object.fromEntries(Object.entries(raw.trailer.value)
  .filter(([k])=>!['/Size','/ID','/Prev','/XRefStm','/Type','/W','/Index','/Length','/Filter','/DecodeParms'].includes(k))));
export function extracted(d) {
  const fields = e => [e.kind,e.text??null,e.box??null,e.clipped,e.lang,e.actual];
  // The event sequence comes from the page streams, not from tag order.
  return d.c.pages.map(p=>[p.box,p.rotate,p.unmarked.concat(p.marks.flatMap(m=>m.events))
    .sort((a,b)=>a.order-b.order).map(fields)]);
}
export function writeCandidate(d, expected, tmp) {
  const delta = Object.entries(expected).filter(([k,v])=>!isDeepStrictEqual(d.raw[k],v));
  const file=join(tmp,'kandidat.pdf');
  if (!delta.length) { copyFileSync(d.file,file); chmodSync(file,0o600);return file; }
  // qpdf may lazily load an object stream over a sparse dictionary update.
  // Supply the complete non-stream definitions, retaining original stream bytes.
  const changed = Object.fromEntries([...Object.entries(expected).filter(([k,v])=>k!=='trailer'&&Object.hasOwn(v,'value')),...delta]);
  const changes = join(tmp,'aenderungen.json');
  writeFileSync(changes,json({qpdf:[d.rawJSON.qpdf[0],changed]}),{mode:0o600});
  tool('qpdf',[d.file,'--update-from-json='+changes,'--stream-data=preserve',file],
    'qpdf konnte die neue Datei nicht schreiben.');
  chmodSync(file,0o600);
  return file;
}
export function samePixels(before, after, tmp, n, render=tool) {
  // Two deterministic Poppler samples, 144 dpi per page, no downsampling.
  for (let first=1; first<=n; first+=8) {
    const last = Math.min(n,first+7);
    for (const [file,prefix] of [[before,'a'],[after,'b']]) {
      const stderr = join(tmp,prefix);
      render('pdftoppm',['-r','144','-f',String(first),'-l',String(last),resolve(file),stderr],
        'Eine Seite konnte nicht vollständig als Bild gelesen werden.');
    }
    for (let i=first;i<=last;i++) {
      const tail='-'+String(i).padStart(String(n).length,'0')+'.ppm';
      const a=join(tmp,'a'+tail), b=join(tmp,'b'+tail);
      if (!readFileSync(a).equals(readFileSync(b))) fail('Nachweis fehlgeschlagen: Seite '+i+' sieht anders aus.');
      rmSync(a); rmSync(b);
    }
  }
}
