import { lexer, operator } from './syntax.mjs';
export function* instructions(bytes) {
  const l=lexer(bytes), args=[];
  for (let t; (t=l.next())!==undefined;) {
    if (!operator(t)) { args.push(t); continue; }
    if (t.op==='BI') {
      // Emit the paint instruction first: an unmarked inline image is already evidence.
      yield ['BI',args.splice(0)];
      l.inlineImage();
    } else yield [t.op,args.splice(0)];
  }
  if(args.length) throw Error('Trailing operands in content stream');
}
export const paint=new Set('S s f F f* B B* b b* sh Do Tj TJ \' " BI'.split(' '));
export function unmarkedPaint(bytes) {
  const marks=[];
  for (const [op,args] of instructions(bytes)) {
    if(op==='BMC'||op==='BDC') marks.push(args[0]==='/Artifact');
    else if(op==='EMC') {
      if(!marks.length) throw Error('Unmatched EMC in appearance stream');
      marks.pop();
    } else if(paint.has(op)&&!marks.includes(true)) return op;
  }
  if(marks.length) throw Error('Unclosed marked content in appearance stream');
  return null;
}
