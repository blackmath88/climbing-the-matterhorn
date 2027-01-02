import {spawnSync} from 'node:child_process';

// Image XObjects are inventoried by dictionary only. Their raster bytes are
// used by the renderer, not by the structure, font, or annotation rules.
export function readQpdf(path,{strict=false,pages=false,env,limit=192*1024*1024}={}) {
  const flags=strict?['--suppress-recovery']:[];
  const read=(args)=>{
    const r=spawnSync('qpdf',[...flags,...args,path],{
      encoding:'utf8',env,maxBuffer:limit,timeout:60000,stdio:['ignore','pipe','pipe'],
    });
    if(r.error) throw r.error;
    if(![0,3].includes(r.status)) throw Object.assign(Error('qpdf konnte die PDF nicht lesen.'),{stderr:r.stderr});
    return JSON.parse(r.stdout);
  };
  const base=['--json=2','--json-key=qpdf'];
  const graph=read([...base,...(pages?['--json-key=pages']:[]),'--json-stream-data=none']);
  const refs=[];
  for(const [key,entry] of Object.entries(graph.qpdf[1])) {
    const d=entry.stream?.dict;
    if(!d) continue;
    // Keep streams a rule might refer to, even when /Subtype is an indirect name.
    if(d['/Subtype']==='/Image') continue;
    const match=/^obj:(\d+) (\d+) R$/.exec(key);
    if(match) refs.push('--json-object='+match[1]+','+match[2]);
  }
  for(let i=0;i<refs.length;i+=512) {
    const part=read([...base,'--json-stream-data=inline',
      '--decode-level='+(strict?'specialized':'generalized'),...refs.slice(i,i+512)]);
    Object.assign(graph.qpdf[1],part.qpdf[1]);
  }
  return graph;
}
