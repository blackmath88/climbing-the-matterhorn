import {readFileSync} from 'node:fs';
export const tab=JSON.parse(readFileSync(new URL('../data/font-tables.json',import.meta.url),'utf8'));
const agl=new Map();
for(const l of readFileSync(new URL('../data/agl.txt',import.meta.url),'utf8').split(/\r?\n/)){
  if(!l||l[0]==='#')continue;
  const [n,h]=l.split(';');
  if(/^[\da-f]+$/i.test(h))agl.set(n,parseInt(h,16));
}
export function unicode(n) {
  const s=n?.split('.')[0];
  if(!s)return null;
  return agl.get(s)??(/^uni[\da-f]{4}$/i.test(s)?parseInt(s.slice(3),16):
    /^u[\da-f]{4,6}$/i.test(s)?parseInt(s.slice(1),16):null);
}
const macOS=tab.MacRomanEncoding.slice();
for(const [i,n] of Object.entries({173:'notequal',176:'infinity',178:'lessequal',179:'greaterequal',
  182:'partialdiff',183:'summation',184:'product',185:'pi',186:'integral',189:'Omega',195:'radical',
  197:'approxequal',198:'Delta',215:'lozenge',219:'Euro',240:'apple'}))macOS[i]=n;
export const macCode=n=>macOS.indexOf(n);
