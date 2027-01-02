// Evaluator only. Never imported by check.mjs.
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {basename,join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {qjson} from './reader.mjs';
const [input,output,...more]=process.argv.slice(2);
if(!input||!output||more.some(x=>x!=='--verify-pixels')||resolve(input)===resolve(output)){
  console.error('Usage: node scrub.mjs ORIGINAL_DIR COPY_DIR [--verify-pixels]');process.exit(2);
}
mkdirSync(output,{recursive:true});
const source=JSON.parse(readFileSync(join(input,'key.json'),'utf8'));
const files=source.files;
if(files.some(f=>typeof f.file!=='string'||basename(f.file)!==f.file))throw Error('invalid filenames');
const scratches=mkdtempSync(join(tmpdir(),'matterhorn-scrub-'));
const ref=(v,raw)=>raw['obj:'+v]?.value??v;
const stats={files:0,pixelChecks:0,structIDs:0,offRoleAlts:0,customRoles:0,infoRemoved:0};
const sha256=b=>createHash('sha256').update(b).digest('hex');
function raster(file,p){
  return sha256(execFileSync('pdftoppm',['-f',String(p),'-l',String(p),'-r','72','-singlefile',resolve(file)],
    {maxBuffer:24*1024*1024,timeout:30000}));
}
try {
  for(const {file} of files) {
    const from=join(input,file), to=join(output,file);
    const j=qjson(from), raw=j.qpdf[1], trailer=raw.trailer.value;
    const catalog=ref(trailer['/Root'],raw), root=ref(catalog?.['/StructTreeRoot'],raw);
    const map=ref(root?.['/RoleMap'],raw);
    // Opaque role names preserve aliases, destinations and chain topology without suggestive names.
    const aliases=new Map(Object.keys(map??{}).map((k,i)=>[k,'/OpaqueRole'+(i+1)]));
    if(root && typeof root==='object')delete root['/IDTree'];
    function walk(v,depth=0){
      if(!v||typeof v!=='object')return;
      if(depth>100)throw Error('scrub recursion limit');
      if(Array.isArray(v)){for(const x of v)walk(x,depth+1);return;}
      if(v['/Type']==='/StructElem'||typeof v['/S']==='string'&&v['/K']!==undefined&&v['/P']!==undefined) {
        if(Object.hasOwn(v,'/ID')){delete v['/ID'];stats.structIDs++;}
        let role=v['/S'];const seen=new Set();
        while(map?.[role]&&!seen.has(role)){seen.add(role);role=map[role];}
        if(['/P','/Span','/Div','/Sect'].includes(role)&&Object.hasOwn(v,'/Alt')){
          delete v['/Alt'];stats.offRoleAlts++;
        }
        if(aliases.has(v['/S'])){v['/S']=aliases.get(v['/S']);stats.customRoles++;}
      }
      for(const x of Object.values(v))walk(x,depth+1);
    }
    walk(raw);
    if(map&&typeof map==='object'){
      const entries=Object.entries(map);
      for(const [k] of entries)delete map[k];
      for(const [k,v] of entries)map[aliases.get(k)]=aliases.get(v)??v;
    }
    if(Object.hasOwn(trailer,'/Info')){delete trailer['/Info'];stats.infoRemoved++;}
    // Keep XMP dc:title, language, ActualText and figure/Link Alt: these can be the decision itself.
    // The pinned generator's XMP has no producer data; all other XMP fields are ignored by check.mjs.
    const path=join(scratches,'input.json');
    writeFileSync(path,JSON.stringify({qpdf:j.qpdf}));
    execFileSync('qpdf',['--json-input',path,resolve(to)],{timeout:30000});
    if(more.length) for(let p=1;p<=j.pages.length;p++){
      if(raster(from,p)!==raster(to,p))throw Error('render changed for '+file+' page '+p);
      stats.pixelChecks++;
    }
    stats.files++;
  }
  writeFileSync(join(output,'key.json'),JSON.stringify(source));
  console.log(JSON.stringify(stats,null,2));
}finally{rmSync(scratches,{recursive:true,force:true});}
