#!/usr/bin/env node
// Nur Zählwerte ausgeben. Die PDFs sowie Text und Bilder bleiben im Arbeitsordner.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {basename,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';

export function words(text) {
  return text.replaceAll('[nicht lesbar]',' ').normalize('NFKC').replaceAll('\u00ad','')
    .toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)??[];
}
export function compare(reference, observed) {
  const left=new Map();
  for(const w of words(observed)) left.set(w,(left.get(w)??0)+1);
  let total=0, matched=0;
  for(const w of words(reference)) {
    total++;
    const n=left.get(w)??0;
    if(n){matched++;left.set(w,n-1);}
  }
  return {referenz:total,gefunden:matched,fehlend:total-matched};
}
const walk=(nodes=[])=>nodes.flatMap(n=>[n.text,n.actualText,n.attributes?.['/ActualText'],...walk(n.items)]);
export function pageText(p) {
  // Nur Seiteninhalt: keine Titel, Nachbarüberschriften, Fragen oder wiederholten Beleglisten.
  return [...walk(p.tree),...walk(p.artifacts),...walk(p.unmarked),...walk(p.detached),...walk(p.continued),...walk(p.appearanceText),
    ...(p.evidence?.ocr??[]).slice(0,20).map(o=>o.text)].filter(x=>typeof x==='string').join('\n');
}
export async function measure(root,file) {
  const {read}=await import(pathToFileURL(join(resolve(root),'pdf-guide','reader.mjs')));
  const pdfText=execFileSync('pdftotext',['-enc','UTF-8',resolve(file),'-'],
    {encoding:'utf8',timeout:120_000,maxBuffer:64*1024*1024,stdio:['ignore','pipe','ignore']}).split('\f');
  if(pdfText.at(-1)==='')pdfText.pop();
  const start=performance.now(), {document}=read(file), ms=performance.now()-start;
  if(pdfText.length!==document.pages.length)throw Error('Seitenanzahl stimmt nicht überein.');
  const seiten=document.pages.map((p,i)=>({seite:i+1,...compare(pdfText[i],pageText(p)),
    zeichenNichtLesbar:p.evidence?.unreadable??0,abschnitteNichtLesbar:p.evidence?.unknownRuns??0}));
  const sum=k=>seiten.reduce((s,p)=>s+p[k],0);
  return {id:basename(file,'.pdf'),seiten:seiten.length,lesezeit_ms:Math.round(ms),
    referenz:sum('referenz'),gefunden:sum('gefunden'),fehlend:sum('fehlend'),
    schlechteste:seiten.sort((a,b)=>b.fehlend-a.fehlend||a.seite-b.seite)};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const [root,...files]=process.argv.slice(2);
  if(!root||!files.length)throw Error('Aufruf: node praxis-woerter.mjs CODE-ORDNER DATEI.pdf …');
  for(const f of files) {
    try {console.log(JSON.stringify(await measure(root,f)));}
    catch(e){process.exitCode=1;console.log(JSON.stringify({id:basename(f,'.pdf'),fehler:e.message}));}
  }
}
