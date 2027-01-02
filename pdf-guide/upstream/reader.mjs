import {resolve} from 'node:path';
import {readQpdf} from '../../pdf-last-rules/lib/qpdf-json.mjs';
import {standard} from '../../pdf-last-rules/lib/pdf.mjs';
import {tokenize, cmap, pdfString, unicode} from './syntax.mjs';
import {simpleFontDecoder} from './simple-font.mjs';
import {localToolEnv} from '../providers.mjs';
export {pdfString};

const I = [1,0,0,1,0,0];
const mul = ([a,b,c,d,e,f],[g,h,i,j,k,l]) =>
  [a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f];
const xy = (m,x,y) => [m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
const arr = x => x == null ? [] : Array.isArray(x) ? x : [x];
const ref = x => typeof x === 'string' && /^\d+ \d+ R$/.test(x);
const bounds = points => {
  let box=null;
  for(const [x,y] of points) if(Number.isFinite(x)&&Number.isFinite(y)) {
    if(!box) box=[x,y,x,y];
    else {box[0]=Math.min(box[0],x);box[1]=Math.min(box[1],y);box[2]=Math.max(box[2],x);box[3]=Math.max(box[3],y);}
  }
  return box;
};
const quad = (m,[a,b,c,d]) => [xy(m,a,b),xy(m,a,d),xy(m,c,b),xy(m,c,d)];
const combine = boxes => bounds(boxes.filter(Boolean).flatMap(([a,b,c,d])=>[[a,b],[c,d]]));

export function qjson(file) {
  try {
    return readQpdf(resolve(file),{pages:true,env:localToolEnv()});
  } catch (e) {
    if(e.code==='ENOENT') throw Error('qpdf ist nicht installiert.');
    if(e.code==='ETIMEDOUT'||e.code==='ENOBUFS') throw Error('qpdf hat das Zeit- oder Speicherlimit überschritten.');
    const raw=e.stderr?.toString()??'';
    if(/password/i.test(raw)) throw Error('Die PDF ist passwortgeschützt und kann nicht gelesen werden.');
    throw Error('qpdf konnte die PDF nicht vollständig lesen. Die Datei ist beschädigt, kein PDF oder verwendet ein nicht unterstütztes Format.');
  }
}

export function readPDF(file) { return readJSON(qjson(file)); }
export function readJSON(json) {
  const raw = json.qpdf?.[1];
  if (!raw || !Array.isArray(json.pages)) throw Error('missing qpdf objects or pages');
  const entry = r => raw['obj:'+r];
  function get(x) {
    for (let n=0;ref(x);n++) {
      if (n>=32) throw Error('indirect reference loop');
      const e=entry(x); if (!e) return undefined;
      x=e.stream?.dict ?? e.value;
    }
    return x;
  }
  const stream = r => {
    const s = entry(r)?.stream;
    if (!s || s.dict['/Filter'] || typeof s.data !== 'string') throw Error('unsupported or missing content stream: '+r);
    return Buffer.from(s.data,'base64').toString('latin1');
  };
  const catalogRef = raw.trailer?.value?.['/Root'], catalog = get(catalogRef);
  if (!catalog || catalog['/Type'] !== '/Catalog') throw Error('missing PDF catalog');
  const issues = new Set(), appearanceIssues=new Set(), pages = [], marks = [], nodes = [], objects = [], fontCache = new Map();
  const note = x => issues.add(x);
  const noteAppearance=()=>appearanceIssues.add('annotation appearance could not be read');
  const root = get(catalog['/StructTreeRoot']);
  if(catalog['/OCProperties'])note('optional-content visibility is not interpreted');
  const parentTree = new Map(), numberSeen = new Set(), numberActive = new Set();
  function numberTree(r,depth=0) {
    if (depth>64 || numberActive.has(r)) throw Error('cyclic or excessive parent number tree');
    if (numberSeen.has(r)) return;
    numberSeen.add(r); numberActive.add(r);
    const d=get(r); if (!d) throw Error('missing parent number tree node');
    const nums=get(d['/Nums']) ?? [];
    if (!Array.isArray(nums) || nums.length%2) throw Error('invalid parent number tree leaf');
    for (let i=0;i<nums.length;i+=2) {
      if (!Number.isInteger(nums[i]) || parentTree.has(nums[i])) throw Error('invalid or duplicate parent tree key');
      parentTree.set(nums[i], nums[i+1]);
    }
    for (const k of arr(get(d['/Kids']))) numberTree(k,depth+1);
    numberActive.delete(r);
  }
  if (root?.['/ParentTree']) numberTree(root['/ParentTree']);
  const roleMap = get(root?.['/RoleMap']) ?? {};
  function mapped(role) {
    const seen=new Set();
    // Eine unzulässige Zuordnung meldet die Dateiregel. Im Abriss darf sie
    // die festgelegte Bedeutung der Standardrolle nicht überschreiben.
    while(!standard.has(role)&&!/^\/H[1-9]\d*$/.test(role)&&!seen.has(role)) {
      const next=get(roleMap[role]);
      if(typeof next!=='string'||!next.startsWith('/'))break;
      seen.add(role);role=next;
    }
    return seen.has(role) ? null : role;
  }
  function inherited(r,key) {
    for (let depth=0;r;depth++) {
      if (depth>=64) throw Error('cyclic or excessive page ancestry');
      const d=get(r); if (!d) return undefined;
      if (d[key] !== undefined) return get(d[key]);
      r=d['/Parent'];
    }
  }
  function font(r) {
    if (fontCache.has(r)) return fontCache.get(r);
    const d=get(r) ?? {}, type=d['/Subtype'], enc=get(d['/Encoding']);
    let decode=null, width=()=>null;
    if (d['/ToUnicode']) {
      try { decode=cmap(stream(d['/ToUnicode']),type==='/Type0'?null:1); } catch { /* do not guess */ }
    } else if (type !== '/Type0') decode=simpleFontDecoder(d,enc,get);
    if (type === '/Type0' && enc === '/Identity-H') {
      const cid=get(arr(get(d['/DescendantFonts']))[0]) ?? {}, w=get(cid['/W']) ?? [], intervals=[];
      for (let i=0;i<w.length && intervals.length<10000;) {
        const start=w[i++], next=get(w[i++]);
        if (Array.isArray(next)) intervals.push([start,start+next.length-1,next]);
        else intervals.push([start,next,w[i++]]);
      }
      width=k=>{ const a=intervals.find(([l,h])=>k>=l&&k<=h); return a ?
        Array.isArray(a[2]) ? a[2][k-a[0]] : a[2] : cid['/DW'] ?? 1000; };
    } else if (type !== '/Type0') {
      const w=get(d['/Widths']) ?? [], first=d['/FirstChar'] ?? 0;
      width=k=>w[k-first] ?? get(d['/FontDescriptor'])?.['/MissingWidth'] ??
        (/Courier/.test(d['/BaseFont'] ?? '') ? 600 : null);
    }
    const info={decode,width,bold:/bold|black|demi|heavy/i.test(d['/BaseFont'] ?? '')};
    fontCache.set(r,info); return info;
  }
  const pageByRef=new Map();
  for (const p of json.pages) {
    const r=p.object, d=get(r);
    if (!d || d['/Type'] !== '/Page') throw Error('invalid page object: '+r);
    const box=inherited(r,'/CropBox') ?? inherited(r,'/MediaBox');
    if (!Array.isArray(box) || box.length!==4 || !box.every(Number.isFinite)) throw Error('invalid page box: '+r);
    const media=inherited(r,'/MediaBox') ?? box;
    const crop=box.map((v,i)=>i<2?Math.max(v,media[i]):Math.min(v,media[i]));
    if(crop[2]<=crop[0]||crop[3]<=crop[1]) throw Error('empty page box');
    const page={ref:r,n:pages.length+1,box:crop,rotate:inherited(r,'/Rotate') ?? 0,marks:[],
      lang:pdfString(d['/Lang']) || pdfString(catalog['/Lang']), annotations:arr(get(d['/Annots']))};
    pages.push(page); pageByRef.set(r,page);
  }
  const scoped=new Map(), formCalls=new Map(), formUses=new Map(), formsWithMCID=new Set();
  const key=(page,scope,mcid)=>JSON.stringify([page,scope,mcid]);
  const notePage=note;
  function interpret(page, pieces, scope, resources, gs, outer, active, appearance=null) {
    const note=appearance?noteAppearance:notePage;
    if (active.size>40) throw Error('form recursion limit');
    const local=[], saved=[], args=[];
    let tm=I,lm=I,textOpen=false,points=[],pathBox=null,clip=false,pendingClip=false,budget=0;
    const point=([x,y])=>{
      if(points.length<9)points.push([x,y]);
      if(!Number.isFinite(x)||!Number.isFinite(y))return;
      if(!pathBox)pathBox=[x,y,x,y];
      else {pathBox[0]=Math.min(pathBox[0],x);pathBox[1]=Math.min(pathBox[1],y);
        pathBox[2]=Math.max(pathBox[2],x);pathBox[3]=Math.max(pathBox[3],y);}
    };
    const all=()=>outer.concat(local);
    const emit = event => {
      if (++budget > 300000 || ++events > 1200000) throw Error('content event limit');
      const stack=all();
      event.order=events; event.page=page.n; event.clipped=Boolean(clip || gs.clipped);
      event.lang=unicode(stack.findLast(x=>x.props?.['/Lang'])?.props?.['/Lang']);
      event.actual=unicode(stack.findLast(x=>x.props?.['/ActualText'])?.props?.['/ActualText']);
      if(appearance){if(event.kind==='text')appearance.push(event);return;}
      const target=stack.findLast(x=>x.mcid!==null || x.artifact) ?? stack.at(-1);
      if (target) target.events.push(event);
      else page.unmarked.push(event);
    };
    const set=(k,v)=>{gs={...gs,[k]:v};};
    const translate=(x,y)=>[1,0,0,1,x,y];
    const show = vals => {
      if (!textOpen || !gs.font || !Number.isFinite(gs.size)) { note('text operator without usable font state'); return; }
      const f=gs.font, start=tm; let str='', advance=0, decoded=true, exact=true, unreadable=0, unknownCount=false;
      for (const v of vals) {
        if (typeof v==='number') {
          if (v < -180 && str && !str.endsWith(' ')) str+=' ';
          advance-=v/1000*gs.size*gs.h;
          continue;
        }
        if (!Buffer.isBuffer(v)) { decoded=false; continue; }
        const glyphs=f.decode?.(v);
        if (!glyphs) { if(v.length) {decoded=false;exact=false;unknownCount=true;str+='[nicht lesbar]';} continue; }
        for (const g of glyphs) {
          if(g.unreadable||/[\u0000\uFFFD]/.test(g.text)) {unreadable++;str+='[nicht lesbar]';}
          else str+=g.text;
          const w=f.width(g.code); if (!Number.isFinite(w)) exact=false;
          advance+=((w ?? 500)/1000*gs.size+gs.cs+(g.code===32?gs.ws:0))*gs.h;
        }
      }
      tm=mul(tm,translate(advance,0));
      const transform=mul(gs.ctm,start), [x,y]=xy(transform,0,gs.rise);
      if (!decoded) note('some visible text could not be decoded');
      const invisible=gs.render===3||gs.render===7;
      const item={kind:'text',text:str||null,x,y,size:Math.hypot(transform[2],transform[3])*Math.abs(gs.size),
        straight:Math.abs(transform[1])+Math.abs(transform[2])<0.0001 && transform[0]>0 && transform[3]>0,
        bold:f.bold,color:gs.color,exact,unreadable,unknownCount,invisible,
        box:bounds(quad(transform,[0,gs.rise,advance,gs.rise+gs.size]))};
      if(invisible) {
        if(appearance)return;
        const stack=all();
        const target=stack.findLast(x=>x.mcid!==null||x.artifact)??stack.at(-1);
        if(++events>1200000) throw Error('content event limit');
        page.invisible.push({item,target});
        if(gs.render===7) clip=true;
        return;
      }
      emit(item);
      if (gs.render>=4) clip=true;
    };
    if(pieces.length) {
      // /Contents arrays form one logical sequence: an array or dictionary of
      // operands may start in one stream and end in the next.
      let end=pieces[0].source.length+1, index=0, ordinal=0;
      const source=pieces.map(p=>p.source).join('\n');
      const onToken=offset=>{
        while(offset>=end && index+1<pieces.length) {
          end+=pieces[++index].source.length+1; ordinal=0;
        }
      };
      const tokens=tokenize(source,onToken);
      let resume;
      for (let next; !(next=tokens.next(resume)).done;) {
        resume=undefined;
        const t=next.value;
        const {r}=pieces[index];
        if (!t || !Object.hasOwn(t,'op')) { args.push(t); if(args.length>10000) throw Error('content operand limit'); continue; }
        const a=args.splice(0), op=t.op;
        if (op==='BI') { note('inline image stops interpretation of a stream'); resume=end; continue; }
        if (op==='q') { saved.push([gs,clip]); if(saved.length>128) throw Error('graphics stack limit'); }
        else if (op==='Q') { if (saved.length) [gs,clip]=saved.pop(); else note('graphics stack underflow'); }
        else if (op==='cm' && a.length===6 && a.every(Number.isFinite)) set('ctm',mul(gs.ctm,a));
        else if (op==='rg'||op==='g'||op==='k') set('color',[op,...a]);
        else if (op==='sc'||op==='scn'||op==='cs') set('color',null);
        else if (op==='gs') { note('extended graphics state not interpreted'); set('clipped',true); }
        else if (op==='BT') { textOpen=true; tm=lm=I; }
        else if (op==='ET') textOpen=false;
        else if (op==='Tf') { set('font',font(get(resources?.['/Font'])?.[a[0]])); set('size',a[1]); }
        else if (op==='Tm' && a.length===6 && a.every(Number.isFinite)) tm=lm=a;
        else if (op==='Td'||op==='TD'||op==='T*') {
          if(op==='TD') set('leading',-a[1]);
          tm=lm=mul(lm,op==='T*'?translate(0,-gs.leading):translate(...a));
        }
        else if (op==='TL') set('leading',a[0]);
        else if (op==='Ts') set('rise',a[0]);
        else if (op==='Tc') set('cs',a[0]);
        else if (op==='Tw') set('ws',a[0]);
        else if (op==='Tz') set('h',a[0]/100);
        else if (op==='Tr') set('render',a[0]);
        else if (op==='Tj') show(a);
        else if (op==='TJ' && Array.isArray(a[0])) show(a[0]);
        else if (op==="'" || op==='"') {
          if(op==='"') {set('ws',a[0]);set('cs',a[1]);}
          tm=lm=mul(lm,translate(0,-gs.leading)); show([a.at(-1)]);
        }
        else if (op==='BMC'||op==='BDC') {
          const props=typeof a[1]==='string'?get(get(resources?.['/Properties'])?.[a[1]]):a[1];
          const mark={tag:a[0],props,mcid:Number.isInteger(props?.['/MCID'])?props['/MCID']:null,
            artifact:a[0]==='/Artifact',page:page.n,pageRef:page.ref,scope,stream:r,ordinal:++ordinal,
            events:[],children:[],object:`${r}#${ordinal}`};
          if(mark.mcid!==null&&scope!==page.ref)formsWithMCID.add(scope);
          local.at(-1)?.children.push(mark); local.push(mark);
          if(!appearance){marks.push(mark);page.marks.push(mark);}
          if (local.length>128) throw Error('marked-content nesting limit');
          if (!appearance&&mark.mcid!==null) {
            const k=key(page.ref,scope,mark.mcid);
            if (!scoped.has(k)) scoped.set(k,[]);
            scoped.get(k).push(mark);
          }
        } else if (op==='EMC') { if(!local.pop()) note('marked-content stack underflow'); }
        else if (op==='Do') {
          const id=get(resources?.['/XObject'])?.[a[0]], d=get(id);
          if(d?.['/Subtype']==='/Form') {
            if(active.has(id)) throw Error('cyclic form XObject: '+id);
            if(!appearance)formCalls.set(id,(formCalls.get(id)??0)+1);
            if(!formUses.has(id))formUses.set(id,[]);
            const use=formUses.get(id);
            if(use.length>=1200000)throw Error('form invocation limit');
            use.push({page:page.n,stream:r,appearance:Boolean(appearance),depth:active.size,name:a[0],
              artifact:all().some(m=>m.artifact),owner:all().findLast(m=>m.mcid!==null),
              marked:all().some(m=>m.mcid!==null)});
            active.add(id);
            interpret(page,[{r:id,source:stream(id)}],id,get(d['/Resources'])??resources,
              {...gs,ctm:mul(gs.ctm,get(d['/Matrix'])??I),clipped:clip||gs.clipped},all(),active,appearance);
            active.delete(id);
          } else if(d?.['/Subtype']==='/Image') emit({kind:'image',object:id,box:bounds(quad(gs.ctm,[0,0,1,1]))});
          else note('unresolved or unsupported XObject');
        } else if(op==='re' && a.length===4) {
          for(const pt of quad(gs.ctm,[a[0],a[1],a[0]+a[2],a[1]+a[3]]))point(pt);
        } else if (['m','l','c','v','y'].includes(op)) {
          for(let i=0;i<a.length;i+=2) point(xy(gs.ctm,a[i],a[i+1]));
        } else if(op==='W'||op==='W*') pendingClip=true;
        else if (/^(?:n|S|s|f\*?|F|[Bb]\*?)$/.test(op)) {
          if(op!=='n' && points.length) emit({kind:'path',color:gs.color,box:pathBox,paint:op,
            points:points.length<=8?points:undefined});
          if(pendingClip) {clip=true;pendingClip=false;}
          points=[];pathBox=null;
        } else if (op==='sh') emit({kind:'shading',box:null});
      }
    }
    if (local.length) note('unclosed marked-content sequence');
  }
  let events=0;
  const graphicsState=ctm=>({ctm,font:null,size:0,leading:0,cs:0,ws:0,h:1,rise:0,render:0,color:['g',0]});
  const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
  for (const p of pages) {
    const contents=json.pages[p.n-1].contents;
    if(!Array.isArray(contents)) throw Error('invalid Contents listing');
    p.unmarked=[];p.invisible=[];p.appearances=[];
    interpret(p,contents.map(r=>({r,source:stream(r)})),p.ref,inherited(p.ref,'/Resources'),
      graphicsState(I),[],new Set());
  }
  // Das normale Erscheinungsbild einer Anmerkung ist kein Teil ihres Seiten-
  // Inhaltsstroms. Es kann trotzdem Text zeichnen, auch in verschachtelten Forms.
  for(const p of pages)for(const r of p.annotations) {
    const annot=get(r), rect=get(annot?.['/Rect']);
    if(!vector(rect,4)||(get(annot?.['/F'])&(2|32)))continue;
    const [x0,y0,x1,y1]=bounds(quad(I,rect));
    if(x1<=p.box[0]||y1<=p.box[1]||x0>=p.box[2]||y0>=p.box[3]||x1===x0||y1===y0)continue;
    const normal=get(annot?.['/AP'])?.['/N'], state=get(annot?.['/AS']);
    const id=entry(normal)?.stream?normal:typeof state==='string'?get(normal)?.[state]:null;
    const d=get(id);
    if(!id||d?.['/Subtype']!=='/Form')continue;
    const box=get(d['/BBox']), matrix=get(d['/Matrix'])??I;
    if(!vector(box,4)||!vector(matrix,6)){noteAppearance();continue;}
    const transformed=bounds(quad(matrix,box));
    if(!transformed)continue;
    const [a,b,c,e]=transformed;
    if(c<=a||e<=b)continue;
    const sx=(x1-x0)/(c-a),sy=(y1-y0)/(e-b);
    const fit=[sx,0,0,sy,x0-a*sx,y0-b*sy], text=[];
    try {
      if(!formUses.has(id))formUses.set(id,[]);
      formUses.get(id).push({page:p.n,appearance:true});
      interpret(p,[{r:id,source:stream(id)}],id,get(d['/Resources'])??inherited(p.ref,'/Resources'),
        graphicsState(mul(fit,matrix)),[],new Set([id]),text);
      if(text.length)p.appearances.push({id:r,box:[x0,y0,x1,y1],events:text});
    } catch {noteAppearance();}
  }
  const seen=new Set();
  function walk(k,parent,pg,depth=0) {
    if(depth>100) throw Error('excessive structure tree depth');
    if (k==null) return;
    const d=get(k);
    if (Array.isArray(d)) { for(const child of d) walk(child,parent,pg,depth+1); return; }
    if (Number.isInteger(d) || d?.['/Type']==='/MCR' || Number.isInteger(d?.['/MCID'])) {
      if(!parent) {note('marked content without structure element');return;}
      const mcid=Number.isInteger(d)?d:d['/MCID'], ownerPage=d?.['/Pg']??pg, scope=d?.['/Stm']??ownerPage;
      let list=scoped.get(key(ownerPage,scope,mcid));
      // Some producers explicitly reference the page content stream in /Stm.
      if (!list && d?.['/Stm']) list=scoped.get(key(ownerPage,ownerPage,mcid))?.filter(m=>m.stream===scope);
      if(!list && !ownerPage && d?.['/Stm'] && formCalls.get(scope)===1)
        list=marks.filter(m=>m.scope===scope && m.mcid===mcid);
      if (list?.length!==1) {
        note('unresolved or ambiguous marked content reference');
        parent.items.push({missing:'content',page:pageByRef.get(ownerPage)?.n??parent.page,mcid});
        return;
      }
      const mark=list[0], owner=get(mark.scope)?.['/StructParents'];
      const backlink=get(parentTree.get(owner))?.[mcid];
      if (root?.['/ParentTree'] && (backlink!==parent.ref || !parent.ref)) note('marked content ParentTree backlink disagrees');
      if (mark.node && mark.node!==parent) { note('multiple owners for marked content');return; }
      mark.node=parent; parent.marks.push(mark); parent.items.push(mark); return;
    }
    if(d?.['/Type']==='/OBJR') {
      const obj=d['/Obj'];
      const p=pageByRef.get(d['/Pg']??get(obj)?.['/P']??pg) ??
        pages.find(p=>p.annotations.includes(obj));
      const backlink=parentTree.get(get(obj)?.['/StructParent']);
      if(!p||!parent||!get(obj)) {
        note('unresolved or inconsistent object reference');return;
      }
      if(root?.['/ParentTree']&&backlink!==parent.ref) note('object reference ParentTree backlink disagrees');
      const item={object:obj,page:p.n,dict:get(obj),node:parent};
      parent.objects.push(item); parent.items.push(item); objects.push(item); return;
    }
    if (!d || typeof d['/S']!=='string') {note('unresolved structure kid');return;}
    if(seen.has(k)) {note('repeated or cyclic structure element');return;}
    seen.add(k);
    const r=ref(k)?k:null, pageRef=d['/Pg']??pg;
    const node={ref:r,object:r??`direct-struct-${nodes.length+1}`,rawRole:d['/S'],role:mapped(d['/S']),
      page:pageByRef.get(pageRef)?.n??null,dict:d,parent,children:[],items:[],marks:[],objects:[],
      ownLang:pdfString(d['/Lang'])};
    nodes.push(node); parent?.children.push(node); parent?.items.push(node);
    walk(d['/K'],node,pageRef,depth+1);
  }
  if(root) walk(root['/K'],null,null);
  for(const m of marks) {
    m.box=combine(m.events.map(e=>e.box));
    m.lang=unicode(m.props?.['/Lang']);
    m.actual=unicode(m.props?.['/ActualText']);
  }
  for(const n of [...nodes].reverse()) {
    const p=new Set([...n.marks,...n.objects,...n.children].map(c=>c.page).filter(x=>x!==null));
    if(n.page===null && p.size===1) n.page=[...p][0];
    n.box=combine([...n.marks,...n.children].map(m=>m.box));
  }
  function titleSource() {
    const id=catalog['/Metadata'];
    if (!id) return null;
    try {return {object:id,xml:Buffer.from(stream(id),'latin1').toString('utf8')};}
    catch {return null;}
  }
  const attributes=n=>{
    const resolveAttrs=x=>arr(get(x)).map(get).filter(v=>v&&typeof v==='object'&&!Array.isArray(v));
    const classMap=get(root?.['/ClassMap']);
    return [...resolveAttrs(n.dict['/A']),...arr(get(n.dict['/C'])).flatMap(c=>resolveAttrs(classMap?.[c]))];
  };
  return {pages,nodes,marks,objects,issues:[...issues],appearanceIssues:[...appearanceIssues],lang:pdfString(catalog['/Lang']),titleSource,attributes,
    hasInteractiveForm:!!catalog['/AcroForm'], catalog, root, get, stream, parentTree, raw,formUses,formsWithMCID};
}
