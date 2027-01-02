import {createHash} from 'node:crypto'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {cases} from './cases.mjs'
import {predictionIdFor,treeFor} from './generate.mjs'
import {render} from './pdf.mjs'

const originalQuestions={
  '09-001':'Does the tagged sequence preserve a logical reading order for this notice?',
  '14-001':'Do the roles distinguish section headings from other prominent text?',
  '15-001':'Are row labels given appropriate relationships to their data?',
  '15-002':'Are column labels given appropriate relationships to their data?',
  '16-003':'Does the structure convey whether the items form a list?',
  '13-001':'Are the drawings treated appropriately in the structure or artifact markings?',
  '01-001':'Is secondary or ornamental material treated according to its function?',
  '01-002':'Is the information needed to act on the notice included in the tag tree?',
}
const words={
  Document:'Document',P:'Paragraph',H1:'Level 1 heading',H2:'Level 2 heading',Sect:'Section',
  Div:'Division',Span:'Inline span',L:'List',LI:'List item',Lbl:'List label',LBody:'List item body',
  Figure:'Figure',Caption:'Caption',Note:'Note',Reference:'Reference',Table:'Table',
  TR:'Table row',TH:'Table header cell',TD:'Table data cell',THead:'Table head group',
  TBody:'Table body group',BlockQuote:'Block quotation',Code:'Code',
  Formula:'Formula',Link:'Link',Annot:'Annotation',Form:'Form',
}
const roleWords=role=>words[role]??role
const html=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const rank=id=>createHash('sha256').update('reviewer-order-v1/'+id).digest('hex')
const line=(depth,value)=>'  '.repeat(depth)+value

function summary(doc,tree,result) {
  const blocks=new Map(doc.blocks.map(b=>[b.id,b]))
  const entries=[]
  function walk(id,depth) {
    if(id.startsWith('@')) {
      const b=blocks.get(id.slice(1))
      entries.push(line(depth,b.lines?b.lines.join(' / '):'[Vector drawing]'))
      return
    }
    if(id.startsWith('!')) {
      const a=doc.annotations[id.slice(1)]
      entries.push(line(depth,'Attached '+(a.subtype==='Link'?'link annotation':'comment annotation')+': '+a.contents))
      return
    }
    const n=tree.nodes[id], mapped=tree.roleMap?.[n.role]
    entries.push(line(depth,roleWords(n.role)+(mapped?' → '+roleWords(mapped):'')))
    if(n.lang) entries.push(line(depth+1,'Language: '+n.lang))
    if(n.scope) entries.push(line(depth+1,'Header scope: '+n.scope.toLowerCase()))
    if(n.numbering) entries.push(line(depth+1,'List numbering: '+({Decimal:'decimal',Disc:'disc bullets'})[n.numbering]))
    if(n.noteId) entries.push(line(depth+1,'Identifier: '+n.noteId))
    if(n.alt) entries.push(line(depth+1,'Alternative description: '+n.alt))
    if(n.actual) entries.push(line(depth+1,'Replacement text: '+n.actual))
    if(n.printField) entries.push(line(depth+1,'Printed field: '+({tv:'text entry',cb:'checkbox'})[n.printField.role]+
      '; '+n.printField.desc+(n.printField.checked?'; state: '+n.printField.checked:'')))
    n.kids.forEach(k=>walk(k,depth+1))
  }
  walk('document',0)
  const untagged=doc.blocks.flatMap(b=>{
    const link=result.links[b.id]
    if(!b.candidate || link.role!=='Artifact') return []
    const subtype=link.artifactType==='Pagination'?' / '+(b.artifactSubtype??'Footer'):''
    return [link.artifactType+subtype+': '+(b.lines?b.lines.join(' / '):'[Vector drawing]')]
  })
  return {tags:entries.join('\n'),untagged}
}

export function reviewerCases() {
  const rows=[]
  for(const doc of cases()) {
    const slots=[...Object.keys(doc.nodes),...(doc.decision.kind==='promote-artifact'?[doc.decision.node]:[])]
    for (const fail of doc.control?[false]:[false,true]) {
      const tree=treeFor(doc,fail), result=render(doc,tree,slots)
      const printed=doc.blocks.filter(b=>b.lines)
      const fallback='One-page notice titled “'+printed[1].text+'”, with '+(printed.length-2)+
        ' other printed text groups below or around the heading.'
      rows.push({id:predictionIdFor(doc,fail),lang:doc.lang,title:tree.xmpTitle??doc.title,
        description:doc.review?.description??fallback,
        question:doc.review?.question??originalQuestions[doc.condition],
        ...summary(doc,tree,result), pdf:result.bytes.toString('base64')})
    }
  }
  if(rows.some(r=>!r.question)) throw Error('Missing reviewer question')
  return rows.sort((a,b)=>rank(a.id)<rank(b.id)?-1:rank(a.id)>rank(b.id)?1:0)
}

const script=`const rows = [...document.querySelectorAll('section[data-id]')];
const count = document.getElementById('count');
function answers() {
  return rows.map(row => {
    const choice = row.querySelector('select').value;
    return choice ? {id:row.dataset.id,verdict:({yes:'pass',no:'fail',unsure:'abstain'})[choice]} : null;
  }).filter(Boolean);
}
function update() {
  count.textContent = answers().length + ' of ' + rows.length + ' answered.';
}
function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
for (const row of rows) {
  row.querySelector('select').addEventListener('change', update);
  row.querySelector('button').addEventListener('click', () => {
    const b64 = row.querySelector('template').content.textContent.trim();
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    download(new Blob([bytes], {type:'application/pdf'}), row.dataset.id + '.pdf');
  });
}
document.getElementById('export').addEventListener('click', () => {
  const data = JSON.stringify({schemaVersion:1,files:answers()}, null, 2) + '\\n';
  download(new Blob([data], {type:'application/json'}), 'reviewer-answers.json');
});
update();`

export function reviewerSheet() {
  const rows=reviewerCases()
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Municipal notice review</title>
<style>
  :root{color-scheme:light dark;font:100%/1.5 system-ui,sans-serif}
  body{max-width:62rem;margin:0 auto;padding:1.2rem}
  header{border-bottom:3px solid #388685;padding-bottom:1.5rem}
  section{border-bottom:1px solid #829694;padding:1.25rem 0 1.6rem;scroll-margin:1rem}
  h2{margin-bottom:.4rem;font-size:1.2rem}
  h2 code{font-size:.9em}
  p{max-width:72ch;margin:.5rem 0 1rem}
  summary{cursor:pointer;font-weight:650;margin:.7rem 0}
  pre{white-space:pre-wrap;overflow-wrap:anywhere;border-inline-start:3px solid #388685;padding:.4rem .8rem}
  button,select{font:inherit;padding:.45rem .7rem}
  .question{display:block;font-weight:650;margin:.9rem 0 .4rem}
  :focus-visible{outline:3px solid #388685;outline-offset:3px}
  @media print{section{break-inside:avoid}button,nav{display:none}}
</style></head>
<body><header><h1>Municipal notice review</h1>
<p>Assess each notice independently against its question. Use the PDF and the structure summary together. Choose “Cannot determine” if the evidence is insufficient. A blank choice is not submitted. Save your answers before reloading or closing this page.</p>
<button id="export" type="button">Export answers as JSON</button>
<p id="count" role="status"></p><nav aria-label="Review navigation"><a href="#row-1">Start review</a></nav></header>
<main>
${rows.map((r,i)=>`<section id="row-${i+1}" data-id="${r.id}" aria-labelledby="heading-${i+1}">
<h2 id="heading-${i+1}">Notice ${i+1} <code>${r.id}</code></h2>
<p>${html(r.description)}</p><p><strong>XMP document title:</strong> <span lang="${r.lang}">${html(r.title)}</span></p>
<button type="button">Download this PDF</button><template>${r.pdf}</template>
<details><summary>Tags in structure order</summary><pre>${html(r.tags)}</pre></details>
${r.untagged.length?`<details><summary>Visible material marked as artifacts</summary><pre>${html(r.untagged.join('\n'))}</pre></details>`:''}
<label class="question" for="answer-${i+1}"${/^(Passt|Passen|Ist|Muss|Steht|Identifiziert)/.test(r.question)?' lang="de"':/^(La |Le |Les |L’|Après |Cette )/.test(r.question)?' lang="fr"':''}>${html(r.question)}</label>
<select id="answer-${i+1}"><option value="">Not answered</option><option value="yes">Yes, appropriate</option><option value="no">No, inappropriate</option><option value="unsure">Cannot determine</option></select>
</section>`).join('\n')}
</main><footer><p><a href="#export">Back to answer export</a></p></footer>
<script>${script}</script>
</body></html>\n`
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  if(process.argv.length!==3) {
    console.error('Usage: node twins/reviewer-sheet.mjs OUTDIR')
    process.exitCode=2
  } else {
    mkdirSync(process.argv[2],{recursive:true})
    writeFileSync(join(process.argv[2],'reviewer-sheet.html'),reviewerSheet())
  }
}
