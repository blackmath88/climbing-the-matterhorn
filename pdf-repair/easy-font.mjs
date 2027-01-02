import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {PDF} from '../pdf-last-rules/lib/pdf.mjs';
import {fontUses} from '../pdf-last-rules/lib/font-use.mjs';
import {model} from '../pdf-last-rules/lib/glyphs.mjs';
import {unicode as glyphUnicode} from '../pdf-last-rules/lib/font-tables.mjs';
import {sfnt} from '../pdf-last-rules/lib/sfnt.mjs';
import {tokenize} from '../pdf-guide/upstream/syntax.mjs';
import {readJSON} from '../pdf-guide/upstream/reader.mjs';
import {inbound} from './easy-entries.mjs';
import {dict, extracted, fail, inTemp, json, ref, tool} from './pdf.mjs';

const conditions=new Set(['31-027','31-028','31-029','17-003']);
export const fontRules={'7.21.7-1':['31-027','17-003'],'7.21.7-2':['31-028','31-029'],'7.7-2':['17-003']};
const missing=()=>({reason:'Die Schrift oder das gezeigte Zeichen lässt sich nicht eindeutig bestimmen. Die Zeichenzuordnung bleibt unverändert.'});
const safeChar=c=>typeof c==='string'&&[...c].length===1&&!/[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\uFFFD]/u.test(c);
const scalar=cp=>Number.isInteger(cp)&&cp>=0&&cp<=0x10ffff&&safeChar(String.fromCodePoint(cp));
const bufferCode=(n,size)=>{const b=Buffer.alloc(size);b.writeUIntBE(n,0,size);return b.toString('hex');};
const hexText=text=>Buffer.from(text,'utf16le').swap16().toString('hex');
const texts=b=>b?.length>0&&b.length%2===0;
function unicodeMaps(bytes,font){
  let cmapOffset;
  for(let i=0;i<bytes.readUInt16BE(4);i++){
    const p=12+16*i;
    if(bytes.toString('ascii',p,p+4)==='cmap')cmapOffset=bytes.readUInt32BE(p+8);
  }
  if(cmapOffset===undefined)return [];
  const maps=[];
  let index=0;
  for(let i=0;i<bytes.readUInt16BE(cmapOffset+2);i++){
    const p=cmapOffset+4+8*i, off=cmapOffset+bytes.readUInt32BE(p+4), format=bytes.readUInt16BE(off);
    if(format===14)continue;
    const map=font.maps[index++];
    if(map.platform===0||map.platform===3&&[1,10].includes(map.encoding)){
      const max={0:255,2:65535,4:65535,6:65535,8:0x10ffff,10:0x10ffff,12:0x10ffff,13:0x10ffff}[format];
      if(max===undefined)throw Error('Unicode-Tabelle der Schrift nicht eindeutig.');
      maps.push({max,get:map.get});
    }
  }
  return maps;
}

// Understand the whole mapping, not a string substitution that might also hit
// a comment, a source code or the second value of an incrementing range.
export function readEasyMap(source,width) {
  if(typeof source!=='string'||source.length>4_000_000||/\busecmap\b/u.test(source))return null;
  const stripped=source.split(/\r?\n/u).map(s=>s.replace(/%.*/u,'')).join('\n');
  const spaces=[], map=new Map(), codes=[];
  const re=/(\d+)\s+begin(codespacerange|bfchar|bfrange)\b([\s\S]*?)end\2\b/gu;
  const rest=stripped.replace(re,(whole,count,mode,body)=>{
    const ts=[...tokenize(body)], step=mode==='bfrange'?3:2;
    if(ts.length!==Number(count)*step)throw Error('CMap-Anzahl falsch.');
    const key=b=>{
      if(!Buffer.isBuffer(b)||b.length!==width)throw Error('CMap hat verschiedene Codebreiten.');
      return b.readUIntBE(0,width);
    };
    const put=(n,b)=>{
      if(!Buffer.isBuffer(b)||!texts(b)||map.has(n)||map.size>=65536)throw Error('CMap ist nicht eindeutig.');
      map.set(n,b.toString('hex'));
    };
    for(let i=0;i<ts.length;i+=step){
      const a=key(ts[i]), b=ts[i+1];
      if(mode==='bfchar'){put(a,b);continue;}
      const z=key(b);
      if(z<a)throw Error('CMap-Bereich läuft rückwärts.');
      if(mode==='codespacerange'){spaces.push([a,z]);continue;}
      const spec=ts[i+2];
      if(Array.isArray(spec)&&spec.length===z-a+1){spec.forEach((v,j)=>put(a+j,v));continue;}
      if(!Buffer.isBuffer(spec))throw Error('CMap-Bereich hat keine gültigen Ziele.');
      const cursor=Buffer.from(spec);
      for(let j=a;j<=z;j++){
        put(j,cursor);
        for(let k=cursor.length-1;k>=0;k--)if(++cursor[k]&255)break;
      }
    }
    codes.push(mode);
    return '';
  });
  if(/\b(?:begin|end)(?:codespacerange|bfchar|bfrange|cidchar|cidrange|notdefchar|notdefrange)\b/u.test(rest)||
     !codes.length||!spaces.length||!map.size||[...map.keys()].some(n=>!spaces.some(([a,b])=>n>=a&&n<=b)))return null;
  const body=rest.match(/\bbegincmap\b([\s\S]*?)\bendcmap\b/u)?.[1];
  if(body===undefined||body.replace(/\/CIDSystemInfo\s*<<\s*\/Registry\s*\([\w-]+\)\s*\/Ordering\s*\([\w-]+\)\s*\/Supplement\s*\d+\s*>>\s*def|\/CMapName\s*\/[\w.-]+\s*def|\/CMapType\s*2\s*def|\/WMode\s*0\s*def/gu,'').trim())return null;
  const ordered=[...spaces].sort((a,b)=>a[0]-b[0]);
  if(ordered.some(([a],i)=>i&&a<=ordered[i-1][1]))return null;
  return {spaces:ordered,map};
}

function writeMap(spaces,map,width) {
  const rows=[...map].sort(([a],[b])=>a-b), chunks=[];
  const pair=(a,b)=>'<'+bufferCode(a,width)+'> <'+b+'>';
  for(let i=0;i<rows.length;i+=100){
    const part=rows.slice(i,i+100);
    chunks.push(part.length+' beginbfchar',...part.map(([k,v])=>pair(k,v)),'endbfchar');
  }
  return Buffer.from([
    '/CIDInit /ProcSet findresource begin','12 dict begin','begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /Adobe-Identity-UCS def','/CMapType 2 def',
    spaces.length+' begincodespacerange',...spaces.map(([a,b])=>pair(a,bufferCode(b,width))),'endcodespacerange',
    ...chunks,'endcmap','CMapName currentdict /CMap defineresource pop','end','end',''
  ].join('\n'),'ascii');
}
const memo=new WeakMap();
function inventory(d) {
  if(memo.has(d))return memo.get(d);
  const result=[];
  try{
    const pdf=new PDF(readFileSync(d.file)), errors=[], uses=fontUses(pdf,e=>errors.push(e));
    if(errors.length){memo.set(d,result);return result;}
    const grouped=Map.groupBy?Map.groupBy(uses,u=>u.raw):uses.reduce((acc,u)=>(acc.has(u.raw)?acc.get(u.raw).push(u):acc.set(u.raw,[u]),acc),new Map());
    for(const [object,all] of grouped){
      if(!ref(object)||!dict(d.raw['obj:'+object]?.value)||!all.some(u=>u.render))continue;
      try{
        const f=pdf.val(object), type=pdf.get(f,'Subtype'), type0=type==='/Type0', width=type0?2:1;
        const desc=type0?pdf.get(f,'DescendantFonts')?.[0]:object, fd=pdf.get(desc,'FontDescriptor');
        if(type0?(pdf.get(f,'Encoding')!=='/Identity-H'||pdf.get(desc,'Subtype')!=='/CIDFontType2'):type!=='/TrueType')continue;
        const m=model(pdf,f);
        if(!m.embedded||m.vertical||!pdf.isStream(fd?.['/FontFile2']))continue;
        const cmapRef=f['/ToUnicode'];
        let tu=null;
        if(cmapRef!==undefined){
          if(!ref(cmapRef)||inbound(d,cmapRef)!==1||!pdf.isStream(cmapRef)||pdf.get(cmapRef,'UseCMap')!==undefined)continue;
          tu=readEasyMap(pdf.stream(cmapRef).toString('latin1'),width);
          if(!tu)continue;
        }
        const fontBytes=pdf.stream(fd['/FontFile2']), font=sfnt(fontBytes), used=new Map();
        for(const u of all){
          if(u.bytes.length%width)throw Error('Unvollständiger Zeichencode.');
          for(const k of m.decode(u.bytes)){
            if((k.length??1)!==width)throw Error('Wechselnde Codebreiten.');
            const existing=used.get(k.value);
            if(!existing||(!existing.render&&u.render))used.set(k.value,u);
          }
        }
        const glyph=code=>{
          const entry=[...m.decode(Buffer.from(bufferCode(code,width),'hex'))];
          const g=entry.length===1&&m.resolve(entry[0]);
          return g&&!g.notdef&&Number.isInteger(g.id)&&g.id>0?g.id:null;
        };
        let inverse=null;
        function evidence(want) {
          if(inverse)return inverse;
          inverse=new Map();
          const maps=unicodeMaps(fontBytes,font);
          // All Unicode subtables must agree, including aliases. A symbol
          // subtable is not proof of Unicode, even if its codes resemble ASCII.
          const record=(gid,cp)=>{
            if(!want.has(gid))return;
            if(!inverse.has(gid))inverse.set(gid,new Set());
            inverse.get(gid).add(cp);
          };
          for(const m of maps){
            for(let cp=0;cp<=m.max;cp++){
              if(cp===0xd800)cp=0xe000;
              const gid=m.get(cp);if(gid)record(gid,cp);
            }
          }
          for(const [name,gid] of font.names){
            if(!name.includes('.')){
              const cp=glyphUnicode(name);if(cp!==null)record(gid,cp);
            }
          }
          return inverse;
        }
        const name=type0&&pdf.get(pdf.get(desc,'CIDSystemInfo'),'Ordering');
        const identity=type0&&readOrdering(name)==='Identity';
        const bad=new Map();
        for(const [code,value] of tu?.map??[])if(['0000','feff','fffe'].includes(value))bad.set(code,value);
        const relevant=new Set([
          ...(!tu?[...used.keys()]:[]),...bad.keys(),...[...used.keys()].filter(code=>tu&&!tu.map.has(code))
        ].map(glyph).filter(Boolean));
        const resolve=(code)=>{
          const gid=glyph(code);
          if(!gid)return null;
          let found;
          try{found=evidence(relevant).get(gid);}catch{inverse=new Map();}
          const cp=found?.size===1?[...found][0]:null;
          return {code,gid,text:scalar(cp)?String.fromCodePoint(cp):null};
        };
        result.push({object,pdf,width,tu,cmapRef,used,bad,resolve,all,
          uncovered:!tu&&(identity||(!type0&&((pdf.get(fd,'Flags')??0)&4)!==0))});
      }catch{ /* The font did not yield complete proof. */ }
    }
  }catch{ /* A broken font inventory cannot prove a text mapping. */ }
  memo.set(d,result);return result;
}
function readOrdering(s){
  if(typeof s!=='string')return '';
  return s.startsWith('u:')?s.slice(2):s.startsWith('b:')?Buffer.from(s.slice(2),'hex').toString('ascii'):'';
}
const codeName=(c,w)=>bufferCode(c,w).toUpperCase();
function formulaCodes(d,item) {
  const {pdf,object,width}=item, out=new Set();
  for(const n of d.c.nodes.filter(n=>n.role==='/Formula'&&n.marks.length===1)){
    const m=n.marks[0], pg=pdf.pages().find(p=>p.page===m.page);
    if(!pg||!m.events.some(e=>e.kind==='text'&&e.unreadable>0))continue;
    const resources=m.scope===m.pageRef?pg.inherited['/Resources']:pdf.get(m.scope,'Resources');
    const codes=new Set();
    try {
      function scan(stream,res,ordinal,depth) {
        if(!res||depth>5)throw Error('Formelschrift nicht eindeutig.');
        let current=null, args=[], seen=0, active=ordinal==null?1:0, state=[];
        for(const t of tokenize(pdf.stream(stream).toString('latin1'))){
          if(!t?.op){args.push(t);continue;}
          const a=args;args=[];
          if(t.op==='BMC'||t.op==='BDC'){
            seen++;if(active||seen===ordinal)active++;
          }else if(t.op==='EMC'){
            if(active)active--;
            if(ordinal!=null&&seen>=ordinal&&!active)break;
          }else if(active){
            if(t.op==='BI'||t.op==='gs')throw Error('Grafikzustand nicht eindeutig.');
            if(t.op==='q')state.push(current);
            if(t.op==='Q')current=state.pop()??null;
            if(t.op==='Tf')current=pdf.get(res,'Font')?.[a[0]];
            if(t.op==='Do'){
              const x=pdf.get(res,'XObject')?.[a[0]];
              if(pdf.get(x,'Subtype')==='/Form')scan(x,pdf.get(x,'Resources'),null,depth+1);
            }
            if(['Tj','TJ',"'",'"'].includes(t.op)){
              if(!current)throw Error('Formelschrift nicht eindeutig.');
              if(current!==object)continue;
              for(const b of t.op==='TJ'?a[0]:[a.at(-1)])if(Buffer.isBuffer(b)){
                if(b.length%width)throw Error('Zeichencode unvollständig.');
                for(let i=0;i<b.length;i+=width)codes.add(b.readUIntBE(i,width));
              }
            }
          }
        }
      }
      scan(m.stream,resources,m.ordinal,0);
      for(const c of codes)out.add(c);
    }catch{ /* Partial attribution is not used. */ }
  }
  return out;
}
export function fontCandidates(d,condition) {
  if(!conditions.has(condition)||d.c.root?.['/Namespaces']||d.c.catalog['/Extensions']||
     !/^1\.[0-7]$/u.test(d.rawJSON.qpdf[0].pdfversion)||d.c.catalog['/Version']&&!/^\/1\.[0-7]$/u.test(d.c.catalog['/Version']))return [];
  const out=[];
  for(const item of inventory(d)){
    const {object,width,tu,cmapRef,used,bad,resolve,all,uncovered}=item;
    let codes=[];
    if(condition==='31-027'&&uncovered)codes=[...used.keys()].sort((a,b)=>a-b);
    if(condition==='31-028'||condition==='31-029')
      codes=[...bad].filter(([,v])=>condition==='31-028'?v==='0000':v!=='0000').map(([c])=>c);
    if(condition==='17-003'&&tu)codes=[...formulaCodes(d,item)].filter(code=>used.has(code)&&!tu.map.has(code));
    if(!codes.length||codes.length>128)continue;
    const groups=condition==='31-027'? [codes] : codes.map(c=>[c]);
    for(const group of groups){
      const glyphs=group.map(resolve);
      if(glyphs.some(x=>!x))continue;
      const askFor=glyphs.filter(g=>g.text===null);
      const page=group.map(c=>used.get(c)).find(u=>u?.render)?.page??all.find(u=>u.render)?.page;
      if(!page)continue;
      const label=glyphs.map(g=>codeName(g.code,width)+(g.text!==null?' = «'+g.text+'»':'')).join(', ');
      const ask=askFor.length?'Fehlende Zeichen in der gezeigten Reihenfolge eingeben ('+askFor.length+'). Ein Leerzeichen kann als U+0020 eingegeben werden.':null;
      out.push({condition,object:cmapRef??object,page,box:null,
        anchor:'easy-font:'+object+':'+group.join(','),kind:ask?'word':'clear',ask,
        title:ask?'Welche Zeichen sehen Sie in der Zeichenprobe?':'Soll der Text diese Zeichen aus der Schrift übernehmen?',
        before:tu?'Die Zuordnung dieser Zeichen enthält einen ungültigen oder fehlenden Wert.':'Der Schrift fehlt die Zeichenzuordnung für den Lesetext.',
        after:ask?'Ihre Zeichen werden im Lesetext verwendet.':'Die Schrift ordnet die Codes so zu: '+label+'.',
        context:'Zeichencodes in der Probe, Zeile für Zeile: '+label+'.',
        change:'Die Zuordnung gilt an allen Stellen mit dieser Schrift und diesen Codes. Die Zeichen auf den Seiten bleiben gleich.',
        certainty:ask?'Die Zeichenform stammt aus der Datei. Ihre Eingabe bestimmt den vorgelesenen Text.':'Die Zuordnung ist aus der eingebetteten Schrift eindeutig.',
        edit:{op:'easy-font',object,cmapRef:cmapRef??null,width,glyphs}});
    }
  }
  return out;
}
export function proposeFont(d,f) {
  if(!conditions.has(f.condition))return null;
  const hits=fontCandidates(d,f.condition).filter(a=>(!f.page||a.page===f.page)&&
    (!f.place.object||[a.object,a.edit.object].includes(f.place.object))&&(!f.place.anchor||f.place.anchor===a.anchor));
  return hits.length===1?hits[0]:missing();
}
export function writeFont(d,raw,e,v,at,allocate) {
  const item=inventory(d).find(x=>x.object===e.object), t=item?.tu;
  if(!item||e.width!==item.width||(item.cmapRef??null)!==e.cmapRef)fail('Die Schriftzuordnung konnte nicht erneut bestimmt werden.');
  const input=v===null?[]:/^U\+[\dA-F]{4,6}(?: +U\+[\dA-F]{4,6})*$/iu.test(v)?
    v.split(/ +/u).map(h=>{const cp=parseInt(h.slice(2),16);return scalar(cp)?String.fromCodePoint(cp):null;}):[...v];
  if(input.length!==e.glyphs.filter(g=>g.text===null).length||input.some(x=>!safeChar(x)))
    fail('Bitte genau die fehlenden, sichtbaren Zeichen eingeben.');
  const values=new Map(t?.map), spaces=t?.spaces??[[0,2**(e.width*8)-1]];
  for(const g of e.glyphs){
    const text=g.text??input.shift();
    if(!spaces.some(([a,b])=>g.code>=a&&g.code<=b))fail('Ein Zeichencode liegt ausserhalb der Zeichentabelle.');
    values.set(g.code,hexText(text));
  }
  const bytes=writeMap(spaces,values,e.width), reread=readEasyMap(bytes.toString('ascii'),e.width);
  if(!reread||reread.map.size!==values.size||[...values].some(([k,v])=>reread.map.get(k)!==v))
    fail('Die Zeichentabelle konnte nicht vollständig nachgelesen werden.');
  const r=e.cmapRef??allocate(null), stream=raw['obj:'+r]?.stream;
  if(e.cmapRef&&(!stream||stream.dict['/Filter']))fail('Die Zeichentabelle kann nicht getrennt gespeichert werden.');
  raw['obj:'+r]={stream:{dict:{...stream?.dict},data:bytes.toString('base64')}};
  if(!e.cmapRef)at(e.object)['/ToUnicode']=r;
}
export function fontPagePreflight(d,expected,selected) {
  const [a]=selected.find(([a])=>a.edit.op==='easy-font')??[];
  if(!a)return expected;
  const e=a.edit, restored={...expected};
  if(e.cmapRef)restored['obj:'+e.cmapRef]=d.raw['obj:'+e.cmapRef];
  else {
    const k='obj:'+e.object,value={...expected[k].value};
    delete value['/ToUnicode'];restored[k]={value};
  }
  return restored;
}
export function expectedReadout(d,expected,selected) {
  if(!selected.some(([a])=>a.edit.op==='easy-font'))return extracted(d);
  return extracted({c:readJSON({...d.rawJSON,qpdf:[d.rawJSON.qpdf[0],expected]})});
}

// Draw a dry-run, one-page proof sheet from the actual embedded font.
// The proof sheet is independent of the source PDF and never becomes output.
export function fontPicture(d,e) {
  return inTemp(null,tmp=>{
    const subset={}, pending=[e.object];
    function deps(x){
      if(ref(x))pending.push(x);
      else if(Array.isArray(x))x.forEach(deps);
      else if(dict(x))Object.values(x).forEach(deps);
    }
    while(pending.length){
      const r=pending.pop(), key='obj:'+r;
      if(subset[key])continue;
      const v=d.raw[key];
      if(!v||Object.keys(subset).length>80)fail('Die Zeichenprobe kann nicht getrennt erstellt werden.');
      subset[key]=v;deps(v.value??v.stream?.dict);
    }
    let id=d.rawJSON.qpdf[0].maxobjectid;
    const fresh=()=>++id+' 0 R', catalog=fresh(), pages=fresh(), page=fresh(), contents=fresh();
    subset.trailer={value:{'/Root':catalog,'/Size':id+1}};
    subset['obj:'+catalog]={value:{'/Type':'/Catalog','/Pages':pages}};
    subset['obj:'+pages]={value:{'/Type':'/Pages','/Kids':[page],'/Count':1}};
    const cols=Math.min(12,e.glyphs.length), width=cols*46+12, height=Math.ceil(e.glyphs.length/cols)*49+12;
    subset['obj:'+page]={value:{'/Type':'/Page','/Parent':pages,'/MediaBox':[0,0,width,height],
      '/Resources':{'/Font':{'/F':e.object}},'/Contents':contents}};
    const samples=e.glyphs.map((g,i)=>{
      const x=6+(i%cols)*46,y=height-6-(Math.floor(i/cols)+1)*49;
      return '0.85 G '+x+' '+y+' 46 49 re S\n0 g BT /F 26 Tf 1 0 0 1 '+(x+10)+' '+(y+13)+' Tm <'+bufferCode(g.code,e.width)+'> Tj ET';
    }).join('\n');
    subset['obj:'+contents]={stream:{dict:{},data:Buffer.from(samples).toString('base64')}};
    const source=join(tmp,'probe.json'), file=join(tmp,'probe.pdf');
    writeFileSync(source,json({qpdf:[{jsonversion:2,pdfversion:'1.7',maxobjectid:id},subset]}),{mode:0o600});
    tool('qpdf',['--json-input',source,file],'Die Zeichenprobe konnte nicht erstellt werden.');
    return tool('pdftoppm',['-singlefile','-scale-to','900','-png',file],'Die eingebetteten Zeichen konnten nicht gezeigt werden.').toString('base64');
  });
}
