import {readFileSync as read, writeFileSync as write} from 'node:fs';
import {resolve, join} from 'node:path';
import {pathToFileURL} from 'node:url';

const normal = value => String(value).normalize('NFC').replaceAll('\uFEFF','').replace(/\s+/gu,' ').trim();
const combinedText = parts => normal(parts.join(' ').replaceAll(' | ',' '));
const isHeading = role => /^\/H(?:[1-9][0-9]*)?$/.test(role);

export function textOwners(dump) {
  const lines = dump.split(/\r?\n/);
  const map = lines.find(line=>line.startsWith('Role map: '));
  const roles = map ? JSON.parse(map.slice('Role map: '.length)) : {};
  const resolveRole = name => {
    const seen = new Set();
    while (Object.hasOwn(roles,name)) {
      if (seen.has(name)) throw Error('Cyclic role map');
      seen.add(name);
      name = roles[name];
    }
    return name;
  };
  const nodes = [], stack = [];
  for (const [i,line] of lines.entries()) {
    const role = /^( *)(\/[^\s]+)(?: |$)/u.exec(line);
    if (role) {
      const depth = role[1].length;
      while (stack.at(-1)?.depth >= depth) stack.pop();
      const node = {depth,rawRole:role[2],role:resolveRole(role[2]),line:i+1,text:[]};
      nodes.push(node); stack.push(node);
      continue;
    }
    const content = /^( +)Content (\{.*\})$/u.exec(line);
    if (!content) {
      if (line && !line.startsWith(' ')) stack.length = 0;
      continue;
    }
    while (stack.at(-1)?.depth >= content[1].length) stack.pop();
    const fields = JSON.parse(content[2]);
    if (typeof fields.text !== 'string') continue;
    const owner = stack.findLast(n=>n.role!=='/Span') ?? stack.at(-1);
    if (owner) owner.text.push(fields.text);
  }
  return nodes.map(n=>({...n,text:combinedText(n.text)})).filter(n=>n.text);
}

export function checkCandidate(candidate, owners) {
  const {answer,text} = candidate;
  if (!['heading','not_heading','unsure'].includes(answer) || typeof text !== 'string' || !normal(text))
    throw Error('Invalid candidate answer/text');
  if (answer === 'unsure') return {...candidate,result:'needs_review',reason:'The page reader was unsure.'};
  if (answer === 'not_heading') return {...candidate,result:'excluded',reason:'Page reader did not identify a heading; this check does not test false headings.'};
  const hits=owners.filter(x=>x.text===normal(text));
  if (hits.length !== 1) return {...candidate,result:'needs_review',
    reason:hits.length?'The visible label matched multiple tag nodes.':'No exact text match in the tag tree.',
    matches:hits.map(({rawRole,role,line})=>({rawRole,role,line}))};
  const {rawRole,role,line}=hits[0];
  return {...candidate,result:isHeading(role)?'heading_tag_present':'candidate_missing_heading',
    evidence:{rawRole,role,line}};
}

export function run({input='heading-review.json',manifestFile='blind/manifest.json',tagsDir='blind/tags'}={}) {
  const from = path => JSON.parse(read(path,'utf8'));
  const review = from(input);
  if (review.schemaVersion !== 1 || !Array.isArray(review.pictures) || !review.pictures.length)
    throw Error('Invalid review schema');
  const manifest = from(manifestFile), findings=[], seen=new Set(), files = new Set();
  for (const {picture,candidates} of review.pictures) {
    if (!/^p-[a-f0-9]{12}$/.test(picture) || !Array.isArray(candidates) || !candidates.length || seen.has(picture))
      throw Error('Invalid input picture/candidates');
    seen.add(picture);
    if (new Set(candidates.map(x=>normal(x.text))).size!==candidates.length)
      throw Error('Duplicate candidate in one picture');
    const entries = manifest.filter(x=>x.picture===picture).sort((a,b)=>a.id.localeCompare(b.id));
    if (!entries.length) throw Error('Picture missing from blind manifest: '+picture);
    for (const {id} of entries) {
      if (!/^[a-f0-9]{12}$/.test(id) || files.has(id)) throw Error('Invalid or duplicate file ID');
      files.add(id);
      const tagsPath=join(tagsDir,id+'.txt');
      const owners=textOwners(read(tagsPath,'utf8'));
      for (const candidate of candidates) findings.push({id,picture,tagsPath,...checkCandidate(candidate,owners)});
    }
  }
  const counts={candidate_missing_heading:0,heading_tag_present:0,excluded:0,needs_review:0};
  for (const f of findings) counts[f.result]++;
  return {schemaVersion:1,scope:review.scope||null,pictures:seen.size,files:files.size,counts,findings};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [input,output]=process.argv.slice(2);
  const report=JSON.stringify(run({input}),null,2)+'\n';
  write(output??'heading-results.json',report);
  process.stdout.write(report);
}
