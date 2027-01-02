import {tokenize} from '../pdf-guide/upstream/syntax.mjs';
import {isDeepStrictEqual as equal} from 'node:util';
import {fail} from './pdf.mjs';

const white=c=>c!==undefined&&'\0\t\n\f\r '.includes(c);
const stop=c=>c===undefined||white(c)||'()<>[]{}/%'.includes(c);
const own=(x,k)=>x!=null&&Object.hasOwn(x,k);
const begin=new Set(['BDC','BMC']);
const marking=new Set([...begin,'EMC']);
const simpleName=/^\/[A-Za-z][A-Za-z0-9._-]*$/;
const bad=why=>fail('Seiteninhalt: '+why);
const plain=x=>x&&typeof x==='object'&&Object.getPrototypeOf(x)===null;
const tokens=s=>{try{return [...tokenize(s)];}catch{bad('Ein Operand lässt sich nicht verlustfrei lesen.');}};
const known=new Set(('b b* B B* BDC BI BMC BT BX c cm CS cs d d0 d1 Do DP EMC ET EX f F f* G g gs h i j J K k l m M MP n q Q re RG rg ri s S SC SCN sc scn sh T* Tc Td TD Tf Tj TJ TL Tm Tr Ts Tw Tz v w W W* y \' "').split(' '));

// Offsets are byte offsets (Latin-1 is a reversible one-code-unit-per-byte view).
// Inline image data is deliberately not located by searching for "EI".
export function parseStream(buffer,{opaque=false}={}) {
  if(!Buffer.isBuffer(buffer)||buffer.length>32*1024*1024)bad('Ungültiger oder zu grosser Datenstrom.');
  const s=buffer.toString('latin1'), ops=[];
  let i=0, args=[], offset;
  const gap=()=>{
    while(i<s.length) {
      if(white(s[i]))i++;
      else if(s[i]==='%')while(i<s.length&&s[i]!=='\r'&&s[i]!=='\n')i++;
      else break;
    }
  };
  function scan(depth=0){
    if(depth>64)bad('Operanden sind zu stark verschachtelt.');
    const c=s[i++];
    if(c==='('){
      let n=1;
      while(i<s.length&&n){
        const x=s[i++];
        if(x==='\\')i++;
        else if(x==='(')n++;
        else if(x===')')n--;
      }
      if(n)bad('Eine Zeichenfolge ist nicht abgeschlossen.');
    }else if(c==='['||c==='<'&&s[i]==='<'){
      const end=c==='['?']':'>>', keys=new Set();if(c==='<')i++;
      for(;;){
        gap();
        if(s.startsWith(end,i)){i+=end.length;break;}
        if(i>=s.length)bad('Ein zusammengesetzter Operand ist nicht abgeschlossen.');
        if(c==='<'){
          const a=i;scan(depth+1);
          const [k]=tokens(s.slice(a,i));
          if(typeof k!=='string'||!k.startsWith('/')||keys.has(k))bad('Ein Wörterbuch enthält einen ungültigen oder doppelten Schlüssel.');
          keys.add(k);gap();
        }
        scan(depth+1);
      }
    }else if(c==='<'){
      const n=s.indexOf('>',i);
      if(n<0)bad('Eine Hex-Zeichenfolge ist nicht abgeschlossen.');
      i=n+1;
    }else if(!c||')>]{}/%'.includes(c)&&c!=='/')bad('Unerwartetes Trennzeichen.');
    else while(!stop(s[i]))i++;
  }
  function checkValue(x){
    if(own(x,'op')&&!plain(x))bad('Ein Operand enthält einen unbekannten Wert.');
    if(Array.isArray(x))x.forEach(checkValue);
    if(plain(x))Object.values(x).forEach(checkValue);
    if(typeof x==='number'&&!Number.isFinite(x))bad('Eine Zahl ist zu gross.');
  }
  while(i<s.length){
    gap();if(i===s.length)break;
    const start=i;scan();
    const raw=s.slice(start,i), vals=tokens(raw);
    if(vals.length!==1)bad('Ein Operand lässt sich nicht eindeutig lesen.');
    const value=vals[0];
    if(own(value,'op')&&!plain(value)){
      const op=value.op;
      if(op==='BI'){
        if(!opaque||args.length)bad('Ein Bild liegt direkt im Datenstrom; die Grenzen sind nicht nachgewiesen.');
        ops.push({op:'BI',args:[],start,end:s.length,bytes:s.slice(start),opaque:true});i=s.length;break;
      }
      if(!known.has(op)&&!opaque)bad('Unbekannter Seitenbefehl: '+op.slice(0,30)+'.');
      if(ops.length>=300000)bad('Zu viele Seitenbefehle.');
      // Do not allow the operand of a mark to be confused with a paint operand.
      if(op==='EMC'&&args.length||begin.has(op)&&
        (typeof args[0]!=='string'||!args[0].startsWith('/')||
          (op==='BMC'?args.length!==1:args.length!==2||
           !(typeof args[1]==='string'&&args[1].startsWith('/')||plain(args[1])))))
        bad('Eine Markierung hat ungültige Operanden.');
      // Keep gaps, comments and spelling; no serializer touches existing paint operators.
      ops.push({op,args,start:offset??start,operator:start,end:i,bytes:s.slice(offset??start,i)});
      args=[];offset=undefined;
    }else{checkValue(value);offset??=start;args.push(value);if(args.length>10000)bad('Zu viele Operanden.');}
  }
  if(args.length)bad('Operanden ohne Seitenbefehl.');
  let end=0;
  const segments=[];
  for(const op of ops){segments.push(buffer.subarray(end,op.start),buffer.subarray(op.start,op.end));end=op.end;}
  segments.push(buffer.subarray(end));
  return {ops,segments};
}

export function markPairs(streams) {
  const stack=[], pairs=[];
  let text=false, textId=0;
  for(const [stream,ops] of streams.entries()){
    let ordinal=0;
    for(const [index,o] of ops.entries()){
      if(o.op==='BT'||o.op==='ET'){
        if(text===(o.op==='BT'))bad('Ein Textblock ist ungültig.');
        text=!text;if(text)textId++;
      }
      if(begin.has(o.op)){
        if(stack.length>=128)bad('Zu viele verschachtelte Markierungen.');
        const m={stream,index,ordinal:++ordinal,o,text:text?textId:0,parent:stack.at(-1),children:[]};
        m.parent?.children.push(m);stack.push(m);pairs.push(m);
      }
      if(o.op==='EMC'){
        const m=stack.pop();
        if(!m||m.text!==(text?textId:0))bad('Eine Markierung kreuzt die Grenze eines Textblocks.');
        Object.assign(m,{endStream:stream,endIndex:index,end:o});
      }
    }
  }
  if(stack.length||text)bad('Eine Markierung oder ein Textblock ist nicht abgeschlossen.');
  return pairs;
}

const safeDict=new Set(['/MCID','/Type','/Subtype','/ActualText','/Lang','/BBox','/Attached']);
export function semanticMark(o) {
  const [tag,p]=o.args;
  return simpleName.test(tag)&&!['/OC','/ReversedChars'].includes(tag)&&
    (o.op==='BMC'||plain(p)&&Object.keys(p).every(k=>safeDict.has(k)));
}
function makeMark(tag,props){
  if(!simpleName.test(tag)||['/OC','/ReversedChars'].includes(tag))bad('Diese Markierung darf nicht bearbeitet werden.');
  if(props===undefined)return tag+' BMC';
  if(!props||Object.keys(props).some(k=>!safeDict.has(k)))bad('Unbekannte Angaben zur Markierung.');
  const number=v=>{
    if(!Number.isFinite(v)||!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(v)))bad('Ungültige Zahl.');
    return String(v);
  };
  const value=(k,v)=>{
    if(k==='/MCID'){
      if(!Number.isSafeInteger(v)||v<0||v>100000)bad('Ungültige Markierungsnummer.');
      return String(v);
    }
    if(k==='/BBox'&&Array.isArray(v)&&v.length===4)return '['+v.map(number).join(' ')+']';
    if((k==='/ActualText'||k==='/Lang')&&typeof v==='string'&&v.length&&v.length<=2000)
      return '<feff'+Buffer.from(v,'utf16le').swap16().toString('hex')+'>';
    if((k==='/Type'||k==='/Subtype')&&simpleName.test(v))return v;
    if(k==='/Attached'&&Array.isArray(v)&&v.every(n=>['/Top','/Bottom','/Left','/Right'].includes(n)))return '['+v.join(' ')+']';
    bad('Ungültige Angaben zur Markierung.');
  };
  return tag+' <<'+Object.entries(props).map(([k,v])=>k+' '+value(k,v)).join(' ')+'>> BDC';
}
const marked=(spec)=>makeMark(spec.tag,spec.props);
const show=new Set(['Tj','TJ']);
const rawAtoms=o=>{
  if(!show.has(o?.op)||o.args.length!==1)bad('Hier steht kein teilbarer Textbefehl.');
  const a=o.op==='Tj'?[o.args[0]]:o.args[0];
  if(!Array.isArray(a)||a.some(x=>!Buffer.isBuffer(x)&&!Number.isSafeInteger(x)))bad('Der Textbefehl enthält einen nicht sicher teilbaren Abstand.');
  return a;
};
const textCommand=(op,a)=>{
  const v=x=>Buffer.isBuffer(x)?'<'+x.toString('hex')+'>':String(x);
  return op==='Tj'?v(a[0])+' Tj':'['+a.map(v).join(' ')+'] TJ';
};
function cutAtoms(o,part,byte){
  const a=rawAtoms(o);
  if(!Number.isInteger(part)||part<0||part>a.length||
     byte!==undefined&&(!Buffer.isBuffer(a[part])||!Number.isInteger(byte)||byte<=0||byte>=a[part].length))
    bad('Die Textgrenze ist ungültig.');
  const l=a.slice(0,part),r=a.slice(part);
  if(byte!==undefined){const b=r.shift();l.push(b.subarray(0,byte));r.unshift(b.subarray(byte));}
  if(!l.some(Buffer.isBuffer)||!r.some(Buffer.isBuffer))bad('Auf beiden Seiten muss Text stehen.');
  return [l,r];
}

// Operations address original operator indexes; apply them as disjoint byte ranges.
export function editStream(buff, requests, {fontAt}={}) {
  if(!requests.length)return {bytes:Buffer.from(buff),splits:[]};
  const {ops}=parseStream(buff), pairs=markPairs([ops]);
  const changes=[], splits=[];
  const put=(start,end,s)=>changes.push({start,end,s});
  const address=i=>{if(!Number.isInteger(i)||!ops[i])bad('Ungültige Befehlsgrenze.');return ops[i];};
  for(const r of requests){
    if(r.kind==='add'){
      const a=address(r.from),b=address(r.through);
      if(r.from>r.through)bad('Der Bereich ist leer.');
      put(a.start,a.start,marked(r.mark)+'\n');put(b.end,b.end,'\nEMC\n');
      continue;
    }
    const m=pairs.find(x=>x.index===r.at);
    if(!m||!semanticMark(m.o))bad('Die gewählte Markierung lässt sich nicht sicher bearbeiten.');
    if(r.kind==='remove'){put(m.o.start,m.o.end,'');put(m.end.start,m.end.end,'');}
    else if(r.kind==='change')put(m.o.start,m.o.end,marked(r.mark));
    else if(r.kind==='split'){
      const b=address(r.before);
      if(r.before<=m.index+1&&r.text===undefined||r.before<=m.index||r.before>=m.endIndex)
        bad('Die Trennstelle liegt nicht innerhalb der Markierung.');
      if(pairs.some(k=>k!==m&&k.index>m.index&&k.index<r.before&&k.endIndex>=r.before))
        bad('Die Trennstelle liegt in einer inneren Markierung.');
      if(r.reframe){
        const {from,until}=r.reframe, start=address(from), end=address(until);
        const inside=ops.slice(m.index+1,m.endIndex);
        if(!r.left||m.text!==0||from!==r.before||until<=from||until>=m.endIndex||end.op!=='ET'||
           inside.filter(x=>x.op==='BT').length!==1||inside.filter(x=>x.op==='ET').length!==1||
           !show.has(b.op)||r.text===undefined||m.children.length)
          bad('Der Textblock lässt sich nicht ohne kreuzende Markierungen trennen.');
        const bt=inside.findIndex(x=>x.op==='BT')+m.index+1;
        const painting=new Set(['Tj','TJ',"'",'"','Do','sh','f','f*','F','s','S','B','B*','b','b*']);
        if(bt>=from||inside.some((x,i)=>painting.has(x.op)&&(i+m.index+1<from||i+m.index+1>=until)))
          bad('Die neue Markierung würde gezeichnete Stücke auslassen.');
        put(m.o.start,m.o.end,'');put(m.end.start,m.end.end,'');
        put(start.start,start.start,marked(r.left)+'\n');
        put(end.start,end.start,'EMC\n');
      }else if(r.left)put(m.o.start,m.o.end,marked(r.left));
      const move='\nEMC\n'+marked(r.right)+'\n';
      if(r.text===undefined)put(b.start,b.start,move);
      else {
        const unit=fontAt?.(r.before);
        if(![1,2].includes(unit))bad('Die Zeichengrenzen und Textpositionen sind nicht nachgewiesen.');
        const [l,h]=cutAtoms(b,r.text.part,r.text.byte);
        if([...rawAtoms(b),...l,...h].some(x=>Buffer.isBuffer(x)&&x.length%unit))
          bad('Die Trennstelle schneidet ein Zeichen.');
        const paintIndex=ops.slice(0,r.before).filter(x=>!marking.has(x.op)).length;
        const lraw=textCommand(b.op,l),hraw=textCommand(b.op,h);
        splits.push({at:paintIndex,unit});
        put(b.start,b.end,lraw+move+hraw);
      }
    }else bad('Unbekannte Art der Änderung.');
  }
  changes.sort((a,b)=>a.start-b.start||a.end-b.end);
  let end=0;
  const pieces=[];
  for(const x of changes){
    if(x.start<end)bad('Zwei Änderungen treffen dieselbe Stelle.');
    pieces.push(buff.subarray(end,x.start),Buffer.from(x.s,'latin1'));end=x.end;
  }
  pieces.push(buff.subarray(end));
  const bytes=Buffer.concat(pieces);
  proveStream(buff,bytes,splits,{fontAt});
  return {bytes,splits};
}

function stableOps(ops){
  const stack=[];
  return ops.filter(o=>{
    if(begin.has(o.op)){const safe=semanticMark(o);stack.push(safe);return !safe;}
    if(o.op==='EMC')return !stack.pop();
    return true;
  });
}
function glyphSteps(op,unit){
  return rawAtoms(op).flatMap(a=>{
    if(!Buffer.isBuffer(a))return [['Abstand',a]];
    if(a.length%unit)bad('Eine Zeichenfolge endet innerhalb eines Zeichens.');
    const out=[];
    for(let i=0;i<a.length;i+=unit)out.push(['Zeichen',a.subarray(i,i+unit).toString('hex')]);
    return out;
  });
}
export function proveStream(oldBytes,newBytes,splits=[],{fontAt}={}){
  const a=parseStream(oldBytes).ops,b=parseStream(newBytes).ops;
  markPairs([a]);markPairs([b]);
  const x=stableOps(a),y=stableOps(b), map=new Map(splits.map(s=>[s.at,s.unit]));
  if(map.size!==splits.length||[...map.keys()].some(k=>!Number.isInteger(k)||k<0||k>=x.length))
    bad('Ungültiger Nachweis für eine Texttrennung.');
  // Unknown/named/optional-content wrappers stay possible for round trip, not edits.
  if([...a,...b].some(o=>begin.has(o.op)&&!semanticMark(o)))bad('Die Wirkung einer Markierung auf die Darstellung ist nicht sicher.');
  let j=0;
  for(const [i,p] of x.entries()){
    if(map.has(i)){
      const u=map.get(i), originalIndex=a.indexOf(p);
      if(![1,2].includes(u)||fontAt?.(originalIndex)!==u||p.op!==y[j]?.op||p.op!==y[j+1]?.op||
        !equal(glyphSteps(p,u),[...glyphSteps(y[j],u),...glyphSteps(y[j+1],u)]))
        bad('Zeichen oder Abstände haben sich geändert.');
      j+=2;
    }else if(p.bytes!==y[j++]?.bytes)bad('Ein Seitenbefehl hat sich geändert.');
  }
  if(j!==y.length)bad('Ein Seitenbefehl fehlt oder ist neu.');
}
