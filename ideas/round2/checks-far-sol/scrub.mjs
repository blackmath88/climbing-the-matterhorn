import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {readPDF} from './reader.mjs';

const ref=s=>typeof s==='string'&&/^\d+ \d+ R$/.test(s);
const qpdf=(...args)=>execFileSync('qpdf',args,{maxBuffer:128*1024*1024,timeout:45000,stdio:['ignore','pipe','pipe']});
function raster(path) {
  const b=execFileSync('pdftoppm',['-r','48',path],{maxBuffer:64*1024*1024,timeout:45000});
  if(!b.length) throw Error('no raster for '+path);
  return createHash('sha256').update(b).digest('hex');
}
const standard=new Set('Document Part Art Sect Div BlockQuote Caption TOC TOCI Index NonStruct Private P H H1 H2 H3 H4 H5 H6 L LI Lbl LBody Table TR TH TD THead TBody TFoot Span Quote Note Reference BibEntry Code Link Annot Ruby Warichu RB RT RP WT WP Figure Formula Form'.split(' ').map(s=>'/'+s));
const tint=(x,salt)=>'/R'+createHash('sha256').update(salt+'\0'+x).digest('hex').slice(0,20);
function strip(graph,salt,traceAlts) {
  const objects=graph.qpdf[1];
  const get=v=>ref(v)?objects['obj:'+v]?.value:v;
  const trailer=objects.trailer.value;
  const catalog=get(trailer['/Root']);
  const root=get(catalog['/StructTreeRoot']);
  const roleMap=get(root?.['/RoleMap']);
  const names=new Map();
  for(const s of Object.keys(roleMap??{}))
    if(!standard.has(s)&&!/^\/H\d+$/.test(s)) names.set(s,tint(s,salt));
  const mapped=s=>names.get(s)??s;
  function role(s) {
    const seen=new Set();
    while(!seen.has(s)&&roleMap?.[s]) { seen.add(s); s=roleMap[s]; }
    return s;
  }
  function fields(d) {
    if(!d||typeof d!=='object')return;
    if(Array.isArray(d)) {d.forEach(fields);return;}
    delete d['/Metadata'];
    if(d['/S']&&('/P' in d||d['/Type']==='/StructElem')) {
      delete d['/ID'];
      d['/S']=mapped(d['/S']);
    }
    for(const v of Object.values(d)) fields(v);
  }
  delete trailer['/Info'];
  delete trailer['/ID'];
  if(root) delete root['/IDTree'];
  for(const [key,o] of Object.entries(objects)) {
    if(traceAlts.has(key) && ['/P','/Span','/Div','/NonStruct','/Private'].includes(role(o.value?.['/S'])))
      delete o.value['/Alt'];
    fields(o.value??o.stream?.dict);
  }
  if(roleMap) {
    const entries=Object.entries(roleMap);
    for(const k of Object.keys(roleMap)) delete roleMap[k];
    for(const [k,v] of entries) roleMap[mapped(k)]=mapped(v);
  }
}
const [input,keyPath,outPath,verify,...extra]=process.argv.slice(2);
if(!input||!keyPath||!outPath||(verify&&verify!=='--verify-pixels')||extra.length)
  throw Error('Usage: node scrub.mjs DIR KEY.json OUTDIR [--verify-pixels]');
const out=resolve(outPath), key=JSON.parse(readFileSync(keyPath,'utf8'));
if(out===resolve(input)) throw Error('Trace-free output must use a separate directory.');
mkdirSync(out,{recursive:true});
const tmp=mkdtempSync(join(tmpdir(),'matterhorn-scrub-'));
try {
  for(const [i,f] of key.files.entries()) {
    if(typeof f.file!=='string'||/[/\\]/.test(f.file)||!f.file.endsWith('.pdf')) throw Error('Invalid PDF basename');
    const src=resolve(input,f.file);
    const opaque=createHash('sha256').update('trace-copy-v1:'+i).digest('hex').slice(0,20)+'.pdf';
    const dst=join(out,opaque);
    const graph=JSON.parse(qpdf('--json-output=2','--json-stream-data=inline',src));
    const traceAlts=new Set(readPDF(src).nodes.filter(n=>n.ref&&n.alt&&
      n.events.length&&n.events.every(e=>e.kind!=='text')).map(n=>'obj:'+n.ref));
    strip(graph,opaque,traceAlts);
    const intermediate=join(tmp,'data.json');
    writeFileSync(intermediate,JSON.stringify(graph));
    qpdf('--json-input','--object-streams=generate',intermediate,dst);
    qpdf('--check',dst);
    if(verify&&raster(src)!==raster(dst)) throw Error('Pixel mismatch: '+f.file);
    key.files[i]={file:opaque,pairId:f.pairId,condition:f.condition,expected:f.expected,control:f.control};
  }
  writeFileSync(join(out,'key.json'),JSON.stringify(key,null,2)+'\n');
  console.log('Rewrote and checked '+key.files.length+' PDFs'+(verify?' and verified identical Poppler rasters.':'.'));
} finally {rmSync(tmp,{recursive:true,force:true});}
