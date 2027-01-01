import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const archive = 'PDF-eyes.zip';
const files = ['prepare.mjs','tags.py','review.mjs','pack.mjs','blind/manifest.json',
  'PROTOCOL.md','README.md','SCORE.md','TOOLS.md','score.mjs','condition-map.json','SCORE.json',
  'heading-check.mjs','heading-check.test.mjs','heading-review.json','heading-results.json','answers.sha256.json'].filter(existsSync);
for (const dir of ['look','answers','checkpoints']) {
  if (existsSync(dir)) for (const f of readdirSync(dir).sort()) files.push(dir+'/'+f);
}
const manifest=JSON.parse(readFileSync('blind/manifest.json','utf8'));
for (const {id,picture} of manifest) {
  if (existsSync('answers/'+id+'.json')) files.push('blind/tags/'+id+'.txt','blind/render/'+id+'.png');
  if (existsSync('look/'+picture+'.md')) files.push('blind/pictures/'+picture+'.png');
}
const res = spawnSync('zip',['-q','-FS',archive,'-@'],{
  input:[...new Set(files)].sort().join('\n')+'\n',encoding:'utf8',
});
if (res.status !== 0) throw Error(res.stderr || 'zip failed');
const check = spawnSync('unzip',['-tq',archive],{encoding:'utf8'});
if (check.status !== 0) throw Error(check.stdout + check.stderr);
console.log(check.stdout.trim());
