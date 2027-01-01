import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const digest = data => createHash('sha256').update(data).digest('hex');
export function folderHash(dir = 'answers') {
  const files = readdirSync(dir).sort();
  if (files.some(x => !/^[a-f0-9]{12}\.json$/.test(x))) throw Error('Unexpected answer filename');
  const entries = files.map(x => digest(readFileSync(join(dir,x))) + '  ' + x + '\n').join('');
  return {algorithm:'SHA-256 of UTF-8 sha256sum-format manifest, sorted by ASCII filename', count:files.length, sha256:digest(entries), entries};
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file:').href) {
  const manifest = JSON.parse(readFileSync('blind/manifest.json', 'utf8'));
  const pictures = new Map();
  for (const x of manifest) {
    if (!pictures.has(x.picture)) pictures.set(x.picture, []);
    pictures.get(x.picture).push(x.id);
  }
  const groups = [...pictures].sort(([a],[b]) => a.localeCompare(b));
  const batches = [];
  let chunk = [], count = 0;
  for (const [picture, ids] of groups) {
    const limit = batches.length ? 20 : 10;
    if (count + ids.length > limit) {
      if (!batches.length) continue;
      batches.push(chunk); chunk = []; count = 0;
    }
    chunk.push({picture,ids}); count += ids.length;
    if (count === limit) { batches.push(chunk); chunk = []; count = 0; }
  }
  if (chunk.length) batches.push(chunk);
  const assigned = new Set(batches.flatMap(b => b.map(x => x.picture)));
  if (assigned.size !== groups.length) {
    const missing = groups.filter(([p]) => !assigned.has(p)).map(([picture,ids]) => ({picture,ids}));
    if (batches[0]?.reduce((s,x)=>s+x.ids.length,0) !== 10) throw Error('Pilot size is not ten');
    batches.push(missing);
  }
  const [cmd, step, input] = process.argv.slice(2);
  if (cmd === 'plan') {
    console.log(JSON.stringify(batches.map(b => ({pictures:b.length,files:b.reduce((s,x)=>s+x.ids.length,0)}))));
  } else if (cmd === 'hash') {
    const value = folderHash();
    delete value.entries;
    if (step) writeFileSync(step, JSON.stringify(value,null,2)+'\n', {flag:'wx'});
    console.log(JSON.stringify(value));
  } else {
    const batch = batches[Number(step)-1];
    if (!batch) throw Error('Unknown batch');
    const ids = batch.flatMap(x=>x.ids).sort();
    if (cmd === 'pictures') {
      console.log(batch.map(x=>x.picture).join('\n'));
    } else if (cmd === 'tags') {
      for (const {picture} of batch) if (!existsSync(join('look',picture+'.md'))) throw Error('Save all page notes first');
      for (const id of ids) {
        const {picture} = manifest.find(x=>x.id===id);
        console.log('=== '+id+' '+picture+' ===\n'+readFileSync(join('blind','tags',id+'.txt'),'utf8').trim());
      }
    } else if (cmd === 'look' || cmd === 'answers') {
      const expected = new Set(cmd === 'look' ? batch.map(x=>x.picture) : ids);
      mkdirSync(cmd, {recursive:true});
      const rows = readFileSync(input,'utf8').trim().split('\n').map(l=>l.split('\t'));
      const pending=[];
      for (const [id,a,b,c,d,e] of rows) {
        if (!expected.delete(id)) throw Error('Unexpected or repeated ID '+id);
        if (cmd === 'look') {
          if (!a || !b || !c || !d || !e) throw Error('Incomplete look '+id);
          pending.push([join('look',id+'.md'), '# '+id+'\n\n- Headings and lists: '+a+'\n- Tables: '+b+'\n- Figures, captions, notes and decoration: '+c+'\n- Language: '+d+'\n- Reading order: '+e+'\n']);
        } else {
          if (!['clean','wrong','cant_tell'].includes(a)) throw Error('Invalid verdict '+id);
          if (a === 'wrong' && (!b || !c || !['sure','unsure'].includes(d) || !e)) throw Error('Incomplete wrong verdict '+id);
          if (a === 'cant_tell' && !b) throw Error('Missing abstention explanation '+id);
          const value = a === 'wrong' ? {verdict:a,condition:b,place:c,confidence:d,reason:e}
            : a === 'cant_tell' ? {verdict:a,reason:b,...(c?{condition:c}:{})}
            : {verdict:a};
          pending.push([join('answers',id+'.json'),JSON.stringify(value,null,2)+'\n']);
        }
      }
      if (expected.size || pending.some(([f])=>existsSync(f))) throw Error('Batch incomplete or already written');
      for (const [f,value] of pending) writeFileSync(f,value,{flag:'wx'});
      console.log(cmd+': '+rows.length+' entries created for batch '+step);
    } else throw Error('Unknown review command');
  }
}
