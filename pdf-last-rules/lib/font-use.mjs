import { instructions } from './content.mjs';
import { dict, nonnull } from './pdf.mjs';
import { model } from './glyphs.mjs';
export function pdfName(s) {
  if(typeof s!=='string'||!s.startsWith('/'))return null;
  const b=Buffer.from(s,'latin1');
  try {return new TextDecoder('utf-8',{fatal:true}).decode(b);}
  catch {return 'n:/'+[...b.subarray(1)].map(c=>c>=33&&c<=126&&!Buffer.from('#%()<>[]{}/').includes(c)?
    String.fromCharCode(c):'#'+c.toString(16).padStart(2,'0')).join('');}
}
const usageCache=new WeakMap();
export function fontUses(pdf,abstain) {
  if(usageCache.has(pdf)){
    const r=usageCache.get(pdf);for(const s of r.errors)abstain(s);return r.out;
  }
  const out=[], errors=new Set(), active=new Set(), completed=new Map(), formUsed=new Set(), defs=new Map();
  let instructionBudget=1500000;
  function collect(res,page,seen=new Set()) {
    const n=pdf.val(res);
    if(!dict(n)||seen.has(n))return;
    seen.add(n);
    function entry(r) {
      const d=pdf.val(r);
      if(!dict(d)||!pdf.isStream(r))return;
      if(!defs.has(d))defs.set(d,{r,res,page});
      collect(d['/Resources'],page,seen);
    }
    for (const k of ['XObject','Pattern']){
      const a=pdf.get(n,k);
      if(dict(a))for(const r of Object.values(a))if(pdf.get(r,'Subtype')==='/Form'||pdf.get(r,'PatternType')===1)entry(r);
    }
    const g=pdf.get(n,'ExtGState');
    if(dict(g))for(const r of Object.values(g))entry(pdf.get(pdf.get(r,'SMask'),'G'));
  }
  const lookup=(r,k,n)=>{
    const d=pdf.get(r,k), key=pdfName(n);
    return key==null?undefined:d?.[key];
  };
  function show(bytes,s,page,obj,live,res,depth) {
    if(!Buffer.isBuffer(bytes))throw Error('Invalid text-showing operand');
    if(!bytes.length)return;
    const font=pdf.val(s.font);
    if(!dict(font)){
      errors.add('Text shown without a statically resolved current font');return;
    }
    out.push({raw:s.font,font,page,bytes,render:live&&s.mode!==3,obj});
    if(pdf.get(font,'Subtype')==='/Type3') {
      try{
        const m=model(pdf,font);
        for(const v of m.decode(bytes)){
          const g=m.resolve(v);
          if(g.r)visit(g.r,page,pdf.get(font,'Resources')??res,s,live&&s.mode!==3,depth+1);
        }
      }catch(e){errors.add(e.message);}
    }
  }
  function visit(r,page,resources,state,live,depth=0) {
    const n=pdf.val(r);
    if(active.has(n)||depth>80){errors.add('Recursive content stream');return;}
    if(!completed.has(n))completed.set(n,[]);
    const jobs=completed.get(n);
    const res=pdf.get(n,'Resources')??resources;
    if(jobs.some(j=>j.res===res&&j.font===state.font&&j.mode===state.mode&&j.page===page&&(j.live||!live)))return;
    jobs.push({res,font:state.font,mode:state.mode,page,live});formUsed.add(n);
    active.add(n);
    try { scan(pdf.stream(r),page,res,{...state},r,live,depth); }
    catch(e){errors.add(e.message);}
    finally{active.delete(n);}
  }
  function scan(b,page,res,state,obj,live,depth) {
    const save=[];
    for(const [op,a] of instructions(b)){
      if(--instructionBudget<0)throw Error('PDF content instruction budget exhausted');
      if(op==='q')save.push({...state});
      else if(op==='Q'){if(save.length)state=save.pop();}
      else if(op==='Tf')state.font=lookup(res,'Font',a[0]);
      else if(op==='Tr')state.mode=a[0];
      else if(op==='gs'){
        const n=lookup(res,'ExtGState',a[0]), f=pdf.get(n,'Font');
        if(Array.isArray(f))state.font=f[0];
        const mask=pdf.get(pdf.get(n,'SMask'),'G');
        if(pdf.isStream(mask))visit(mask,page,res,state,live,depth+1);
      }else if(op==='Do'){
        const f=lookup(res,'XObject',a[0]);
        if(pdf.get(f,'Subtype')==='/Form')visit(f,page,res,state,live,depth+1);
        else if(!nonnull(pdf.val(f)))errors.add('Unresolved content XObject');
      }else if(op==='scn'||op==='SCN'){
        const pat=lookup(res,'Pattern',a.at(-1));
        if(pdf.get(pat,'PatternType')===1)visit(pat,page,res,state,live,depth+1);
      }else if(op==='Tj'||op==="'"||op==='"')show(a.at(-1),state,page,obj,live,res,depth);
      else if(op==='TJ'){
        if(!Array.isArray(a[0]))throw Error('Invalid TJ operand');
        for(const x of a[0])if(typeof x!=='number')show(x,state,page,obj,live,res,depth);
      }
    }
  }
  for (const p of pdf.pages()) {
    const res=pdf.val(p.inherited['/Resources']);
    collect(res,p.page);
    try{
      const streams=pdf.list(p.n['/Contents']);
      const merged=Buffer.concat(streams.flatMap(r=>[pdf.stream(r),Buffer.from('\n')]));
      scan(merged,p.page,res,{font:null,mode:0},streams.length===1?streams[0]:p.raw,true,0);
    }catch(e){errors.add(e.message);}
    for(const a of pdf.list(p.n['/Annots'])){
      const ap=pdf.get(a,'AP');
      if(dict(ap))for(const alt of Object.values(ap)){
        const seq=pdf.isStream(alt)?[alt]:dict(pdf.val(alt))?Object.values(pdf.val(alt)):[];
        for(const r of seq){
          collect(pdf.get(r,'Resources'),p.page);
          visit(r,p.page,res,{font:null,mode:0},true);
        }
      }
    }
  }
  // 31-030 says "any content stream": independently examine accessible, unused
  // Form definitions too when their operators can resolve a font in that context.
  for(const [n,{r,res,page}] of defs)if(!formUsed.has(n))visit(r,page,res,{font:null,mode:0},false);
  usageCache.set(pdf,{errors,out});
  for(const s of errors)abstain(s);
  return out;
}
