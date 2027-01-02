import {pdfString} from '../reader.mjs';
export {pdfString};
export const tidy=s=>(s??'').normalize('NFC').replace(/\s+/gu,' ').trim();
export const lower=s=>tidy(s).toLowerCase();
export const words=s=>lower(s).match(/\p{L}+/gu)??[];
export const ancestors=function*(n){ for(;n;n=n.parent) yield n; };
export const has=(n,re)=>[...ancestors(n)].some(a=>re.test(a.role??''));
export const heading=n=>/^\/H(?:[1-9]\d*)?$/.test(n?.role??'');
export const own=n=>n.marks.flatMap(m=>m.events);
export const paint=n=>own(n).filter(e=>e.kind!=='text');
export const textEvents=n=>own(n).filter(e=>e.kind==='text');
export const plain=n=>tidy(textEvents(n).map(e=>e.text).join(' '));
export const markText=m=>tidy(m.events.filter(e=>e.kind==='text').map(e=>e.text).join(' '));
export const simple=n=>n?.children.length===0 && n.marks.length===1 && n.marks[0].events.length>0 &&
  n.marks[0].events.every(e=>e.kind==='text'&&e.text&&e.straight&&!e.clipped);
export const one=n=>simple(n)&&textEvents(n).length===1?textEvents(n)[0]:null;
export const hit=(n,why)=>({object:n.object,page:n.page,why});
export const siblings=n=>n.parent?.children??[];
export const alt=n=>pdfString(n?.dict['/Alt']);
export const actual=n=>pdfString(n?.dict['/ActualText']);
export const overlap=(a,b)=>a&&b&&Math.min(a[2],b[2])>=Math.max(a[0],b[0])&&Math.min(a[3],b[3])>=Math.max(a[1],b[1]);
export const across=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]));
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const quoted=s=>/^["“«„»‹‘'][\s\S]{12,}["”»“«›’']\s*[.!?]?$/.test(tidy(s));
export function accessibleExtra(n) {
  const chain=[...ancestors(n)];
  return tidy([...chain.flatMap(a=>[alt(a),actual(a)]),
    ...n.marks.flatMap(m=>[m.actual,m.events.map(e=>e.actual||e.text||'').join(' ')])].join(' '));
}
