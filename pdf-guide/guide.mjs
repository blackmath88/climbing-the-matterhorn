#!/usr/bin/env node
import {readFileSync,mkdirSync,mkdtempSync,statSync,rmSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {read,renderPages} from './reader.mjs';
import {makePackets,filesProvider,validateAnswer,json} from './packets.mjs';
import {html} from './report.mjs';
import {rules,merge,runVera,activeRules} from './findings.mjs';
import {isNetwork,networkProvider} from './providers.mjs';
import {runFileRules,fileRules} from './filerules.mjs';
import {moreRules} from './more-rules.mjs';

export function options(args) {
  const [file,...rest]=args;
  if(!file||file.startsWith('--')) throw Error('Aufruf: node pdf-guide/guide.mjs DATEI.pdf --out ORDNER [--provider none|files|openai-compatible|anthropic] [--answers ORDNER] [--send] [--verapdf]');
  const o={file,provider:'none'};
  const seen=new Set();
  for(let i=0;i<rest.length;i++) {
    const flag=rest[i];
    if(['--verapdf','--send'].includes(flag)&&!seen.has(flag)) {seen.add(flag);o[flag.slice(2)]=true;continue;}
    if(!['--out','--provider','--answers'].includes(flag)||seen.has(flag)||!rest[i+1]||rest[i+1].startsWith('--'))
      throw Error('Ungültige oder doppelte Option.');
    seen.add(flag);o[flag.slice(2)]=rest[++i];
  }
  if(!o.out||(!['none','files'].includes(o.provider)&&!isNetwork(o.provider))||(o.answers&&o.provider!=='files'))
    throw Error('Bitte --out und einen bekannten Anbieter angeben. --answers ist nur mit --provider files möglich.');
  if(o.send&&!isNetwork(o.provider)) throw Error('--send ist nur mit einem Modellserver möglich.');
  return o;
}

export async function run(o,{onNotice=console.error}={}) {
  const provider=o.provider==='files'?filesProvider(o.out,o.answers):
    isNetwork(o.provider)?networkProvider(o.provider,{send:o.send,log:onNotice}):null;
  const st=statSync(o.file,{throwIfNoEntry:false});
  if(!st?.isFile()) throw Error('Die Eingabe ist keine lesbare PDF-Datei.');
  const {document,core}=read(o.file);
  const temp=mkdtempSync(join(tmpdir(),'pdf-guide-'));
  try {
    const images=renderPages(o.file,temp,document.pages.length);
    mkdirSync(o.out,{recursive:true,mode:0o700});
    const packets=provider?makePackets(document,images,readFileSync(o.file)):[];
    if(provider?.announce) provider.announce(packets,images);
    const findings=rules(core), review=[];
    const technical=runFileRules(o.file,undefined,core);findings.push(...technical.findings);
    if(o.verapdf) try {findings.push(...runVera(o.file));} catch(e) {document.issues.push(e.message);}
    for(let i=0;i<packets.length;i++) {
      const packet=packets[i];
      try {
        const answer=await provider.review(packet,images[i]);
        if(answer===null) {review.push({page:packet.page,status:'ausstehend'});continue;}
        const result=validateAnswer(packet,answer);
        findings.push(...result.findings);
        review.push({page:packet.page,status:result.rejected.length?'teilweise abgelehnt':'eingelesen',messages:result.rejected});
      } catch(e) {review.push({page:packet.page,status:'nicht auswertbar',messages:[e.code?'Die lokale Antwortdatei konnte nicht gelesen werden.':e.message]});}
    }
    writeFileSync(join(o.out,'reader.json'),json(document),{mode:0o600});
    const report={version:1,title:document.title,pageCount:document.pages.length,provider:o.provider,
      issues:document.issues,ruleCoverage:core.issues.length?'übersprungen':'ausgeführt',
      rules:[...activeRules,...Object.entries({...fileRules,...moreRules}).map(([condition,[test]])=>({condition,test}))],
      notDecided:technical.open,review,findings:merge(findings)};
    writeFileSync(join(o.out,'report.json'),json(report),{mode:0o600});
    writeFileSync(join(o.out,'report.html'),html(report,images),{mode:0o600});
    return report;
  } finally {rmSync(temp,{recursive:true,force:true});}
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try {const report=await run(options(process.argv.slice(2)));
    console.log(`${report.pageCount} Seiten gelesen. ${report.findings.length} Hinweise. Das ist keine Bestätigung der Barrierefreiheit.`);
  } catch(e) {console.error('PDF-Prüfung abgebrochen: '+e.message);process.exitCode=1;}
}
