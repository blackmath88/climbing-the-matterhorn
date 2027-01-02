import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {tokens,pdfString,cmap} from './syntax.mjs';

const ref=x=>typeof x==='string' && /^\d+ \d+ R$/.test(x);
const name=x=>typeof x==='string' && x.startsWith('/')?x.slice(1):null;
const ident=[1,0,0,1,0,0];
const mul=([a,b,c,d,e,f],[g,h,i,j,k,l])=>
  [a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f];
const xy=([a,b,c,d,e,f],x,y)=>[a*x+c*y+e,b*x+d*y+f];
const bounds=ps=>ps.length?ps.reduce(([l,b,r,t],[x,y])=>[Math.min(l,x),Math.min(b,y),Math.max(r,x),Math.max(t,y)],[Infinity,Infinity,-Infinity,-Infinity]):null;
const rect=(m,x,y,w,h)=>[xy(m,x,y),xy(m,x+w,y),xy(m,x,y+h),xy(m,x+w,y+h)];
const list=x=>x==null?[]:Array.isArray(x)?x:[x];
const finite=x=>typeof x==='number' && Number.isFinite(x);
const mcKey=(pg,stm,id)=>JSON.stringify([pg,stm,id]);
const ordinal=r=>ref(r)?Number(r.split(' ')[0]):null;

export function readPDF(file) {
  let j;
  try {
    j=JSON.parse(execFileSync('qpdf',['--json','--json-key=qpdf','--json-key=pages',
      '--json-stream-data=inline','--decode-level=generalized',resolve(file)],
    {maxBuffer:128*1024*1024,timeout:45000,stdio:['ignore','pipe','pipe']}));
  } catch(e) {
    throw Error('qpdf could not read PDF: '+(e.stderr?.toString().trim()||e.message));
  }
  const obj=j.qpdf[1];
  const get=x=>ref(x)?obj['obj:'+x]?.value??obj['obj:'+x]?.stream?.dict:x;
  const stream=x=>{
    const s=obj['obj:'+x]?.stream;
    if(!s || typeof s.data!=='string' || s.dict['/Filter'])
      throw Error('unavailable decoded content stream: '+x);
    return Buffer.from(s.data,'base64');
  };
  const catalog=get(obj.trailer?.value?.['/Root']);
  if(!catalog || !j.pages?.length) throw Error('missing catalog or page tree');
  const structRef=catalog['/StructTreeRoot'], root=get(structRef);
  const nodes=[], nodeRefs=new Map(), markup=new Map(), events=[], groups=[], pages=[], issues=[];
  const objrs=[], parentTree=new Map(), fonts=new Map(), painted=[], seenMc=new Set();
  let steps=0;
  function tick() { if(++steps>1500000) throw Error('analysis operation limit reached'); }
  function inherited(p,k) {
    const seen=new Set();
    while(p && !seen.has(p)) {
      seen.add(p);
      const d=get(p);
      if(d?.[k]!==undefined) return get(d[k]);
      p=d?.['/Parent'];
    }
    return null;
  }
  function role(s) {
    const map=get(root?.['/RoleMap']), seen=new Set();
    if(/^\/H\d+$/.test(s??'')) return name(s);
    while(map?.[s] && !seen.has(s)) { seen.add(s); s=map[s]; }
    return seen.has(s)?null:name(s);
  }
  function tree(r,seen=new Set(),depth=0) {
    if(r==null) return;
    tick(); if(depth>100||seen.has(r)) throw Error('cyclic or deep ParentTree');
    const x=get(r);
    if(!x) throw Error('unresolved ParentTree node');
    seen.add(r);
    const nums=get(x['/Nums'])??[];
    for(let i=0;i<nums.length;i+=2) parentTree.set(nums[i],nums[i+1]);
    for(const child of list(get(x['/Kids']))) tree(child,seen,depth+1);
    seen.delete(r);
  }
  tree(root?.['/ParentTree']);
  function walk(r,parent,pg,lang,depth) {
    tick(); if(depth>100) throw Error('deep or cyclic structure tree');
    const d=get(r);
    if(typeof d==='number') {
      if(parent) parent.mc.push({pg,stm:null,id:d});
      return;
    }
    if(Array.isArray(d)) { for(const child of d) walk(child,parent,pg,lang,depth+1); return; }
    if(!d || typeof d!=='object') return;
    pg=d['/Pg']??pg;
    if(d['/Type']==='/MCR' || Number.isInteger(d['/MCID'])) {
      if(parent) parent.mc.push({pg,stm:d['/Stm']??null,id:d['/MCID']});
      return;
    }
    if(d['/Type']==='/OBJR') {
      if(parent) { const o={pg,ref:d['/Obj'],node:parent}; parent.objrs.push(o); objrs.push(o); }
      return;
    }
    if(!d['/S']) return;
    if(ref(r) && nodeRefs.has(r)) throw Error('structure element reused or cyclic: '+r);
    lang=pdfString(d['/Lang'])??lang;
    const n={ref:ref(r)?r:null,object:ordinal(r),pg,role:role(d['/S']),lang,
      parent,children:[],mc:[],events:[],objrs:[],alt:pdfString(d['/Alt']),actual:pdfString(d['/ActualText'])};
    nodes.push(n);
    if(ref(r)) nodeRefs.set(r,n);
    if(parent) parent.children.push(n);
    walk(d['/K'],n,pg,lang,depth+1);
  }
  walk(root?.['/K'],null,null,pdfString(catalog['/Lang']),0);
  for(const n of nodes) for(const m of n.mc) if(m.pg && Number.isInteger(m.id)) {
    const k=mcKey(m.pg,m.stm,m.id);
    if(markup.has(k)) markup.set(k,null);
    else markup.set(k,n);
  }
  function font(r) {
    if(fonts.has(r)) return fonts.get(r);
    const f=get(r)??{}, base=name(f['/BaseFont'])??'';
    const desc=get(f['/FontDescriptor'])??get(get(get(f['/DescendantFonts'])?.[0])?.['/FontDescriptor']);
    let decode=()=>null;
    try {
      if(f['/ToUnicode']) decode=cmap(stream(f['/ToUnicode']));
      else if(['/Type1','/TrueType'].includes(f['/Subtype']) &&
        /^(?:[A-Z]{6}\+)?(?:Helvetica|Times|Courier|Arial)(?:$|[-,])/.test(base) &&
        (f['/Encoding']==null || ['/WinAnsiEncoding','/MacRomanEncoding','/StandardEncoding'].includes(f['/Encoding'])))
        decode=b=>b.every(x=>x>=32&&x<=126)?b.toString('ascii'):null;
    } catch { /* Geometry can still be read; textual rules refuse undecoded glyphs. */ }
    const result={decode,r,bold:/(?:bold|black|demi|heavy)/i.test(base) || (desc?.['/FontWeight']??0)>=650};
    fonts.set(r,result); return result;
  }
  function run(parts,page,resources,initial,outer,form=null,active=new Set()) {
    const stateStack=[], mark=[...outer], limit=mark.length;
    let g={...initial}, tm=ident, tlm=ident, path=[], args=[], inText=false, clipPath=false;
    const different=(x,y)=>Math.abs(x-y)>0.01;
    function emit(e,streamRef) {
      tick();
      const nearest=[...mark].reverse();
      const group=nearest.find(m=>m.id!==null || m.tag==='Artifact')??null;
      const record={...e,page:page.number,pg:page.ref,stream:streamRef,group,
        artifact:nearest.find(m=>m.tag==='Artifact')??null,
        actual:nearest.find(m=>m.actual!==null)?.actual??null,
        lang:nearest.find(m=>m.lang!==null)?.lang??null,object:ordinal(streamRef)};
      events.push(record); page.events.push(record);
      if(group) group.events.push(record);
    }
    for(const src of parts) {
      for(const token of tokens(stream(src))) {
        tick();
        if(!token?.word) { args.push(token); continue; }
        const a=args; args=[];
        const op=token.word;
        if(op==='q') stateStack.push({...g});
        else if(op==='Q') { if(!stateStack.length) throw Error('unbalanced Q'); g=stateStack.pop(); }
        else if(op==='cm' && a.length===6 && a.every(finite)) g.ctm=mul(g.ctm,a);
        else if(op==='BDC'||op==='BMC') {
          if(a[0]==='/OC') page.uncertain=true;
          const d=(typeof a[1]==='string'?get(get(resources?.['/Properties'])?.[a[1]]):a[1])??{};
          const m={tag:name(a[0]),id:Number.isInteger(d['/MCID'])?d['/MCID']:null,pg:page.ref,
            form,stream:src,page:page.number,type:name(d['/Type']),subtype:name(d['/Subtype']),
            actual:pdfString(d['/ActualText']),lang:pdfString(d['/Lang']),events:[],node:null};
          if(m.id!==null) {
            const key=mcKey(page.ref,form,m.id);
            if(seenMc.has(key)) page.uncertain=true;
            seenMc.add(key);
          }
          mark.push(m); groups.push(m);
        } else if(op==='EMC') {
          if(mark.length<=limit) throw Error('unbalanced EMC');
          mark.pop();
        } else if(op==='Do') {
          const r=get(resources?.['/XObject'])?.[a[0]], d=get(r);
          if(d?.['/Subtype']==='/Form') {
            if(!ref(r) || active.has(r) || active.size>=40) throw Error('unresolved, cyclic or deep Form XObject');
            if(d['/OC']) page.uncertain=true;
            active.add(r);
            run([r],page,get(d['/Resources'])??resources,
              {...g,ctm:mul(g.ctm,get(d['/Matrix'])??ident)},mark,r,active);
            active.delete(r);
          } else if(d?.['/Subtype']==='/Image') {
            if(d['/OC']) page.uncertain=true;
            emit({kind:'image',box:bounds(rect(g.ctm,0,0,1,1))},src);
          } else throw Error('unrecognized XObject: '+a[0]);
        } else if(op==='BT') { tm=tlm=ident; inText=true; }
        else if(op==='ET') inText=false;
        else if(op==='Tf') { g.font=font(get(resources?.['/Font'])?.[a[0]]); g.size=a[1]; }
        else if(op==='Tm' && a.length===6 && a.every(finite)) tm=tlm=a;
        else if(op==='Td'||op==='TD'||op==='T*'||op==="'"||op==='"') {
          if(op==='TD') g.leading=-a[1];
          tm=tlm=mul(tlm,[1,0,0,1,op==='Td'||op==='TD'?a[0]:0,op==='Td'||op==='TD'?a[1]:-g.leading]);
        } else if(op==='TL') g.leading=a[0];
        else if(op==='Tr') g.render=a[0];
        else if(op==='Ts') g.rise=a[0];
        else if(op==='Tz') g.hscale=a[0]/100;
        else if(op==='rg'||op==='g'||op==='k') g.fill=op+':'+a.join(',');
        else if(op==='RG'||op==='G'||op==='K') g.stroke=op+':'+a.join(',');
        else if(['W','W*'].includes(op)) clipPath=true;
        else if(op==='gs'||op==='SCN'||op==='scn'||op==='cs'||op==='CS'||op==='sh') page.uncertain=true;
        else if(op==='m'||op==='l'||op==='c'||op==='v'||op==='y')
          for(let i=0;i+1<a.length;i+=2) path.push(xy(g.ctm,a[i],a[i+1]));
        else if(op==='re') path.push(...rect(g.ctm,...a));
        else if(['n','S','s','f','F','f*','B','B*','b','b*'].includes(op)) {
          if(clipPath) page.uncertain=true;
          if(op!=='n' && path.length) {
            const box=bounds(path);
            emit({kind:'path',op,box,fill:g.fill,stroke:g.stroke,points:path},src);
          }
          path=[]; clipPath=false;
        }
        if(inText && ['Tj','TJ',"'",'"'].includes(op)) {
          const cells=op==='TJ'?a[0]:[a.at(-1)];
          if(!Array.isArray(cells)) throw Error('invalid text-show operands');
          const m=mul(g.ctm,tm), [x,y]=xy(m,0,g.rise);
          const size=Math.hypot(m[2],m[3])*Math.abs(g.size??0);
          const runs=cells.map(c=>Buffer.isBuffer(c)?g.font?.decode(c)??null:finite(c)?(c< -200?' ':''):null);
          const t=runs.includes(null)?null:runs.join('');
          if(g.render>=4) page.uncertain=true;
          if(g.render!==3 && g.render!==7)
            emit({kind:'text',text:t,x,y,size,bold:g.font?.bold??false,fill:g.fill,
              horizontal:finite(x)&&finite(y)&&m[0]>0 && m[3]>0 && !different(m[1],0)&&!different(m[2],0),
              render:g.render},src);
          // Widths are not inferred. A subsequent show without a reposition
          // still has a reliable baseline, but not a reliable horizontal anchor.
          if(tm!==null) tm=[...tm.slice(0,4),NaN,NaN];
        }
      }
    }
    if(mark.length!==limit) throw Error('unbalanced marked content');
    if(args.length) throw Error('unterminated content operation');
  }
  for(const p of j.pages) {
    const page={number:p.pageposfrom1,ref:p.object,events:[],uncertain:false,
      box:inherited(p.object,'/CropBox')??inherited(p.object,'/MediaBox'),
      rotation:inherited(p.object,'/Rotate')??0,annots:list(get(get(p.object)?.['/Annots']))};
    pages.push(page);
    try {
      if(catalog['/OCProperties']) page.uncertain=true;
      run(p.contents,page,inherited(p.object,'/Resources'),
        {ctm:ident,fill:'g:0',stroke:'G:0',render:0,rise:0,leading:0},[]);
      painted.push(page.number);
    } catch(e) { page.uncertain=true; issues.push({page:page.number,why:e.message}); }
  }
  if(!painted.length) throw Error('no page content could be read: '+issues.map(x=>'page '+x.page+': '+x.why).join('; '));
  for(const m of groups) if(m.id!==null) {
    const k=mcKey(m.pg,m.form,m.id), streamOwner=get(m.form??m.pg);
    const pt=get(parentTree.get(streamOwner?.['/StructParents']));
    const backlink=nodeRefs.get(pt?.[m.id]);
    const direct=markup.get(k);
    const pageStreamMatch=!m.form && markup.get(mcKey(m.pg,m.stream,m.id));
    const candidate=direct??pageStreamMatch??(backlink && backlink.mc.some(x=>x.id===m.id &&
      (!x.pg || x.pg===m.pg) && (x.stm===m.form || (!m.form && x.stm===m.stream)))?backlink:null);
    if((markup.has(k) && !direct) || (backlink && candidate && backlink!==candidate)) continue;
    if(candidate) {
      m.node=candidate;
      for(const e of m.events) { e.node=candidate; candidate.events.push(e); }
    }
  }
  for(const o of objrs) {
    const d=get(o.ref);
    o.object=ordinal(o.ref);
    o.subtype=name(d?.['/Subtype']);
    o.box=get(d?.['/Rect']);
    o.page=pages.find(p=>p.ref===(o.pg??d?.['/P']) || p.annots.includes(o.ref))?.number??null;
    o.backlinkMatches=parentTree.get(d?.['/StructParent'])===o.node.ref;
  }
  return {pages,nodes,groups,events,objrs,issues,tagged:!!root};
}
