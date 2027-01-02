import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const dir = new URL('./pdfs/',import.meta.url);
export const fixtures = (await Promise.all(readdirSync(new URL('./',import.meta.url))
  .filter(s=>/^batch\d+\.mjs$/.test(s)).sort()
  .map(async s=>(await import(new URL(s,import.meta.url))).fixtures))).flat();
export const filename = ([condition,id]) => condition + '-' + id + '.pdf';
if (fileURLToPath(import.meta.url) === process.argv[1]) {
  mkdirSync(dir,{recursive:true});
  for (const f of fixtures) writeFileSync(new URL(filename(f),dir),f[3]);
  writeFileSync(new URL('key.json',dir), JSON.stringify(fixtures.map(f=>({condition:f[0],file:filename(f),expected:f[2]?'fail':'pass'})),null,2)+'\n');
}
