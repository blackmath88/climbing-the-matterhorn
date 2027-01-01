import {readFileSync as read, writeFileSync as write, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {basename, dirname, join} from 'node:path';
import {folderHash} from './review.mjs';

const [keyFile = 'corpus/twins/key.json', mappingFile = 'blind/sealed/mapping.json',
  jsonOut = 'SCORE.json', mdOut = 'SCORE.md'] = process.argv.slice(2);
const json = path => JSON.parse(read(path,'utf8'));
const frozen = json('answers.sha256.json');
const now = folderHash();
if (frozen.count !== 141 || now.count !== frozen.count || now.sha256 !== frozen.sha256)
  throw Error('Answer freeze does not match');
const key = json(keyFile).files;
const mapping = json(mappingFile);
const manifest = new Map(json('blind/manifest.json').map(x=>[x.id,x.picture]));
const notes = new Set(readdirSync('look'));
const files = new Map(key.map(x=>[x.file,x]));
const direct = json(new URL('./condition-map.json',import.meta.url));
if (key.length !== frozen.count || files.size !== key.length || manifest.size !== key.length ||
    Object.keys(mapping).length !== key.length || new Set(Object.values(mapping).map(basenameOnly)).size !== key.length ||
    notes.size !== new Set(manifest.values()).size)
  throw Error('Corpus/manifest/mapping counts do not match');
function basenameOnly(path) {return basename(path);}
function normalize(a) {
  if (a.verdict !== 'wrong') return null;
  if (a.condition === 'table_header') {
    const text = a.place + ' ' + a.reason;
    if (/\b(row header|heads that row|row.s hours)\b/i.test(text)) return '15-001';
    if (/\bcolumn\b/i.test(text)) return '15-002';
    throw Error('Header finding did not state row or column');
  }
  if (a.condition === 'quote_role') {
    if (/included in its block quote/i.test(a.reason)) return '09-002';
    if (/is mapped to/i.test(a.reason)) return '02-002';
    return '09-003';
  }
  if (!direct[a.condition]) throw Error('Unknown finding label '+a.condition);
  return direct[a.condition];
}
const totals = () => ({bad:0,correct:0,findSure:0,findUnsure:0,alarmSure:0,alarmUnsure:0,
  falseAlarmSure:0,falseAlarmUnsure:0,wrongConditionSure:0,wrongConditionUnsure:0,
  cantTellBad:0,cantTellCorrect:0,cleanBad:0,cleanCorrect:0});
const groups = {};
const overall = totals();
const rows = [];
for (const [id,path] of Object.entries(mapping)) {
  const expected = files.get(basename(path));
  const picture = manifest.get(id);
  if (!expected || !picture || !notes.has(picture+'.md')) throw Error('Unmatched key or missing page note');
  const pdf = join(dirname(dirname(mappingFile)),'pdf',id+'.pdf');
  if (createHash('sha256').update(read(pdf)).digest('hex') !== expected.sha256) throw Error('PDF hash mismatch');
  const a = json(join('answers',id+'.json'));
  const reported = normalize(a);
  const bad = expected.expected === 'fail';
  if (!bad && expected.expected !== 'pass') throw Error('Invalid key outcome');
  const group = groups[expected.condition] ??= {...totals(), label:expected.conditionText};
  group[bad?'bad':'correct']++; overall[bad?'bad':'correct']++;
  const suffix = a.confidence === 'sure' ? 'Sure' : 'Unsure';
  let outcome;
  if (a.verdict === 'wrong' && bad && reported === expected.condition) {
    outcome = 'find'; group['find'+suffix]++; overall['find'+suffix]++;
  } else if (a.verdict === 'wrong') {
    outcome = bad ? 'wrong condition' : 'alarm on correct';
    const metric = bad ? 'wrongCondition' : 'falseAlarm';
    group[metric+suffix]++; overall[metric+suffix]++;
  } else if (a.verdict === 'cant_tell') {
    outcome = "can't tell"; const metric = bad ? 'cantTellBad' : 'cantTellCorrect';
    group[metric]++; overall[metric]++;
  } else if (a.verdict === 'clean') {
    outcome = bad ? 'miss' : 'clean'; const metric = bad ? 'cleanBad' : 'cleanCorrect';
    group[metric]++; overall[metric]++;
  } else throw Error('Invalid verdict '+id);
  if (a.verdict === 'wrong' && outcome !== 'find') {
    if (!(reported in groups)) {
      const sample = key.find(x=>x.condition===reported);
      if (!sample) throw Error('Reported condition absent from benchmark');
      groups[reported]={...totals(),label:sample.conditionText};
    }
    groups[reported]['alarm'+suffix]++; overall['alarm'+suffix]++;
  }
  const {condition:answerLabel,...answer} = a;
  rows.push({file:expected.file,id,picture,condition:expected.condition,expected:expected.expected,
    control:expected.control,ambiguous:Boolean(expected.ambiguous),reported,outcome,...answer,
    ...(answerLabel?{answerLabel}:{})});
}
rows.sort((a,b)=>a.file.localeCompare(b.file));
const target = ['01-001','01-002','04-001','06-004','09-002','09-003','11-007','13-002','13-003','13-006','14-001','17-001','18-001'];
const conditions = Object.fromEntries(Object.entries(groups).sort(([a],[b])=>a.localeCompare(b)));
const falses=rows.filter(x=>x.outcome==='alarm on correct');
const wrongOnBad=rows.filter(x=>x.outcome==='wrong condition');
const other=rows.filter(x=>x.outcome==="can't tell" || x.outcome==='miss');
const pipe = s => String(s).replaceAll('|','\\|');
const split = (g,x) => g[x+'Sure']+' / '+g[x+'Unsure'];
const header = [
  '# PDF eyes: locked-answer score',
  '',
  'Benchmark: [pinned twin key](https://github.com/blackmath88/climbing-the-matterhorn/blob/b008822ff6b574c1ac0ba1092ab066441b158540/twins/key.json). The key is condition-level; “correct” below means expected pass for the named condition, not that every feature of the PDF is independently correct.',
  '',
  'Verified pre-key SHA-256: `'+now.sha256+'` ('+now.count+' answers). All 141 source PDF hashes also match the key.',
  '',
  'Code checks whether the condition matches the key. For credited files, the model also manually checked the written locations against the planted issues after unblinding; this was not independent adjudication. Conditions were normalized after the freeze from the written diagnoses: row/column depends on the named relationship; quote findings distinguish a wrong mapping, wrong local role and overbroad nesting. No answer file was changed.',
  '',
  'Finds and alarms are split sure / unsure. “Alarms raised” counts non-matching findings by the reported condition (including wrong conditions on bad files). “Correct-file alarms” counts them by the benchmark condition of that correct file. “Can’t tell” is split keyed-bad / keyed-correct. A non-matching flag on a bad file is not a find.',
  '',
  '## All conditions',
  '',
  '| Condition | Keyed bad / correct | Finds | Alarms raised | Correct-file alarms | Wrong condition on bad | Can’t tell | Bad called clean |',
  '|---|---:|---:|---:|---:|---:|---:|---:|',
];
const table = Object.entries({...conditions,Total:overall}).map(([c,g])=>
  '| '+c+' | '+g.bad+' / '+g.correct+' | '+split(g,'find')+' | '+split(g,'alarm')+' | '+split(g,'falseAlarm')+' | '+split(g,'wrongCondition')+' | '+g.cantTellBad+' / '+g.cantTellCorrect+' | '+g.cleanBad+' |');
const focuses=target.map(c=>{
  const g=conditions[c];
  const names=rows.filter(x=>x.condition===c && x.expected==='fail').map(x=>'  - '+x.file+': '+x.outcome+
    (x.confidence?' ('+x.confidence+')':'')+(x.reason?' '+x.reason:' The frozen answer was clean.')).join('\n');
  return '- **'+c+' '+g.label+':** '+(g.findSure+g.findUnsure)+'/'+g.bad+' finds ('+split(g,'find')+' sure / unsure); '+
    (g.falseAlarmSure+g.falseAlarmUnsure)+' correct-file alarms; '+(g.cantTellBad+g.cantTellCorrect)+' abstentions.\n'+names;
});
const details=(items)=>items.length?items.map(x=>'- **'+x.file+'** ('+x.id+', keyed '+x.condition+
  ', reported '+(x.reported??'none')+', '+(x.confidence??x.outcome)+'): '+(x.place?x.place+'. ':'')+
  (x.reason??'The frozen answer was clean.')):['None.'];
const names=Object.entries(conditions).map(([id,g])=>'- **'+id+':** '+pipe(g.label));
const markdown=[...header,...table,'','## The 13 requested conditions, individually','',...focuses,
  '','## Every alarm on a keyed-correct file','',...details(falses),
  '','## Wrong-condition flags on keyed-bad files','',...details(wrongOnBad),
  '','## Misses and abstentions','',...details(other),
  '','## Condition names','',...names,''].join('\n');
write(jsonOut,JSON.stringify({answerSha256:now.sha256,overall,conditions,rows},null,2)+'\n');
write(mdOut,markdown);
console.log(JSON.stringify({overall,alarms:falses,wrongOnBad,other},null,2));
