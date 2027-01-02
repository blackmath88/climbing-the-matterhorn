import { mkdirSync,writeFileSync } from 'node:fs';
import { stress } from './stress-fixtures.mjs';
const out=new URL('../stress-pdfs/',import.meta.url);
mkdirSync(out,{recursive:true});
for(const [id,desc,,bytes] of stress)writeFileSync(new URL(id+'-'+desc+'.pdf',out),bytes);
