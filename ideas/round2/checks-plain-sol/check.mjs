import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readPDF} from './reader.mjs';
import {conditions} from './conditions.mjs';
import {rules} from './rules/index.mjs';

export function check(file) {
  const doc=readPDF(file), findings=[], abstained=[];
  for(const [condition,[,evidence]] of Object.entries(conditions)) {
    const matches=doc.issues.length ? [] : rules[condition]?.(doc) ?? [];
    if(matches.length) {
      for (const {object,page,why} of matches)
        findings.push({condition,object,page:page??null,why});
    } else {
      abstained.push({condition,why:doc.issues.length
        ? 'Incomplete reader evidence: '+doc.issues.join('; ')+'. '+evidence
        : (rules[condition]?'No sufficiently specific contradiction established. ':'No implemented decisive test. ')+evidence});
    }
  }
  return {findings,abstained};
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  if(process.argv.length!==3) {
    console.error('Usage: node check.mjs FILE.pdf'); process.exitCode=2;
  } else {
    try {console.log(JSON.stringify(check(process.argv[2])));}
    catch(e) {
      const why='Unreadable PDF: '+e.message;
      console.error(why);process.exitCode=1;
      console.log(JSON.stringify({findings:[],abstained:Object.keys(conditions).map(condition=>({condition,why}))}));
    }
  }
}
