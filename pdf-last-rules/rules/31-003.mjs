// UA1:7.21.3.1-1: the CIDFont Supplement must be at least that of its CMap.
// Compare all reachable Type 0 font dictionaries; Identity-H and Identity-V are exempt.
// Abstains for unknown predefined CMaps or unavailable Supplement values.
import { reachableFonts, supplement } from '../lib/cmap.mjs';
export default function(pdf,flag,abstain) {
  for(const {raw,n,page} of reachableFonts(pdf)) if(pdf.get(n,'Subtype')==='/Type0') {
    const e=pdf.get(n,'Encoding');
    if(e==='/Identity-H'||e==='/Identity-V')continue;
    const ds=pdf.get(n,'DescendantFonts'),d=Array.isArray(ds)?pdf.val(ds[0]):null;
    const c=pdf.get(pdf.get(d,'CIDSystemInfo'),'Supplement');
    try {
      if(!Number.isInteger(c)||c<0) throw Error('CIDFont has no valid CIDSystemInfo Supplement');
      const m=supplement(pdf,n['/Encoding']);
      if(c<m)flag(raw,page,'CIDFont Supplement '+c+' is less than CMap Supplement '+m);
    }catch(e){abstain(e.message);}
  }
}
