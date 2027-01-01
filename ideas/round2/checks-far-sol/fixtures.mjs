import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const q=(s)=>'('+s.replace(/[\\()]/g,'\\$&')+')';
export function fixture(file,index,{variant='normal'}={}) {
  const o=[null], n=()=>{o.push('');return o.length-1;};
  const put=(r,s)=>{o[r]=s;return r;}, add=s=>put(n(),s), ref=r=>r+' 0 R';
  const refs=a=>'['+a.map(ref).join(' ')+']';
  const stream=(s,d='')=>add('<< /Length '+Buffer.byteLength(s,'latin1')+' '+d+' >>\nstream\n'+s+'\nendstream');
  const cat=n(), pt=n(), root=n(), nt=n(), doc=n();
  const font=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const bold=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const info=add('<< /Title (Fictional two-column reader test) /Author (Perplexity Computer) >>');
  const pgs=[], section=[], leaves=[], forms=[];
  const pagecount=2+index%4;
  for(let i=0;i<pagecount;i++) {
    const p=n(), innerNode=n(), rightNode=n(), topNode=n(), sec=n(), linkNode=n(), outer=n();
    pgs.push(p); section.push(sec);
    forms.push(outer);
    const right='Column right record '+(i+1)+' in folio '+index;
    const text=(x,y,t,face='F',size=11)=>'BT /'+face+' '+size+' Tf 1 0 0 1 '+x+' '+y+' Tm '+q(t)+' Tj ET\n';
    const marked=(id,s)=>'/Span << /MCID '+id+' >> BDC\n'+s+'EMC\n';
    const art=(s,type='Pagination')=>'/Artifact << /Type /'+type+' >> BDC\n'+s+'EMC\n';
    const inner=stream('/Span << /MCID 0 >> BDC /Span BMC\nBT /F 11 Tf 1 0 0 1 0 0 Tm '+
      '[(Column \\050left\\051 ) 25 (record '+(i+1)+') -290 (in folio '+index+')] TJ ET\nEMC EMC',
      '/Type /XObject /Subtype /Form /BBox [0 0 250 35] /Matrix [1 0 0 1 0 2] /StructParents '+(100+i));
    const outerDict='/Type /XObject /Subtype /Form /BBox [0 0 258 45] /Resources << /Font << /F '+ref(font)+' >> /XObject << /Inner '+ref(inner)+' >> >>';
    o[outer]='<< /Length 9 '+outerDict+' >>\nstream\n/Inner Do\nendstream';
    const stuff=variant==='emphatic'?'4 x 8 = 32 seats are available in this row.':
      variant==='capitalized'?'WATER METER DISPLAY':variant==='quote'?'Press + or = to advance.':
      variant==='color'?'Green: admission open. Red: admission closed.':
      variant==='caption'?'Figure 7: see the separately issued drawings.':
      'Inventory, local collection';
    const c1=stream(art(text(45,765,'Collection ledger'))+
      marked(1,text(45,708,'Folio '+(i+1)+': accession records','B',24))+
      '/Span BMC q 1 0 0 1 45 625 cm /Outer'+i+' Do Q EMC\n');
    const decoy=variant==='paraphrase'?
      art('0.2 0.6 0.6 rg 308 561 3 26 re f\n','Layout')+
      art(text(320,573,'Bring the red token to the desk on day '+(i+1)+'.','B'),'Layout'):'';
    const rest=variant==='paraphrase'?text(320,540,'On day '+(i+1)+', carry the red token to the desk.'):
      variant==='formula'?text(320,550,'A = 4 * B','B',18):
      variant==='multilingual'?'/Span << /Lang (fr) >> BDC\n'+text(320,550,'Les cartes sont dans le tiroir. Elles sont pour vous.')+'EMC\n': '';
    const c2=stream(marked(0,text(320,627,right)+text(320,604,stuff,variant==='capitalized'?'B':'F',variant==='capitalized'?16:10)+rest)+decoy+
      marked(2,text(45,540,'Open collection details'))+
      art(text(45,34,'Page '+(i+1)+' of '+pagecount))+
      art('0.2 0.6 0.6 rg 45 745 17 2 re f\n','Layout'));
    const annot=add('<< /Type /Annot /Subtype /Link /P '+ref(p)+' /Rect [45 537 180 552] /Border [0 0 0] /Dest ['+ref(p)+' /Fit] /StructParent '+(200+i)+' >>');
    put(p,'<< /Type /Page /Parent '+ref(pt)+' /Contents '+refs([c1,c2])+' /Annots '+refs([annot])+' /StructParents '+i+' /Tabs /S >>');
    const elem=(r,parent,tag,k)=>put(r,'<< /Type /StructElem /S /'+tag+' /P '+ref(parent)+' /Pg '+ref(p)+' /K '+k+' >>');
    elem(sec,doc,'Sect',refs([topNode,innerNode,rightNode,linkNode]));
    elem(topNode,sec,'H1','1');
    elem(rightNode,sec,variant==='formula'?'Code':'P','0');
    elem(innerNode,sec,'P','<< /Type /MCR /Stm '+ref(inner)+' /MCID 0 >>');
    elem(linkNode,sec,'Link','[2 << /Type /OBJR /Obj '+ref(annot)+' >>]');
    leaves.push(add('<< /Limits ['+i+' '+i+'] /Nums ['+i+' '+refs([rightNode,topNode,linkNode])+'] >>'));
    leaves.push(add('<< /Limits ['+(100+i)+' '+(100+i)+'] /Nums ['+(100+i)+' '+refs([innerNode])+'] >>'));
    leaves.push(add('<< /Limits ['+(200+i)+' '+(200+i)+'] /Nums ['+(200+i)+' '+ref(linkNode)+'] >>'));
  }
  leaves.sort((a,b)=>Number(o[a].match(/Limits \[(\d+)/)[1])-Number(o[b].match(/Limits \[(\d+)/)[1]));
  const xo=forms.map((r,i)=>'/Outer'+i+' '+ref(r)).join(' ');
  put(pt,'<< /Type /Pages /Count '+pgs.length+' /Kids '+refs(pgs)+' /MediaBox [0 0 612 792] /Resources << /Font << /F '+ref(font)+' /B '+ref(bold)+' >> /XObject << '+xo+' >> >> >>');
  put(nt,'<< /Kids '+refs(leaves)+' >>');
  put(cat,'<< /Type /Catalog /Pages '+ref(pt)+' /StructTreeRoot '+ref(root)+' /Lang (en) /MarkInfo << /Marked true >> >>');
  put(root,'<< /Type /StructTreeRoot /K '+ref(doc)+' /ParentTree '+ref(nt)+' >>');
  put(doc,'<< /Type /StructElem /S /Document /P '+ref(root)+' /K '+refs(section)+' >>');
  let pdf='%PDF-1.7\n%\xE2\xE3\xCF\xD3\n';
  const offsets=[0];
  for (let i=1;i<o.length;i++) {
    offsets.push(pdf.length); pdf+=i+' 0 obj\n'+o[i]+'\nendobj\n';
  }
  const xref=pdf.length;
  pdf+='xref\n0 '+o.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+
    'trailer\n<< /Size '+o.length+' /Root '+ref(cat)+' /Info '+ref(info)+' >>\nstartxref\n'+xref+'\n%%EOF\n';
  const raw=file+'.raw';
  writeFileSync(raw,Buffer.from(pdf,'latin1'),{flag:'wx'});
  try { execFileSync('qpdf',['--object-streams=generate','--compress-streams=y',raw,file]); }
  finally { rmSync(raw); }
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  if(![3,4].includes(process.argv.length)||(process.argv[3]&&process.argv[3]!=='--challenge'))
    throw Error('Usage: node fixtures.mjs OUTDIR [--challenge]');
  const dir=resolve(process.argv[2]);
  mkdirSync(dir,{recursive:true});
  if(process.argv[3]) {
    const variants=['emphatic','capitalized','quote','paraphrase','color','caption','formula','multilingual'];
    for(let i=0;i<variants.length;i++) fixture(join(dir,'challenge-'+variants[i]+'.pdf'),20+i,{variant:variants[i]});
  } else for(let i=0;i<20;i++) fixture(join(dir,'independent-'+i+'.pdf'),i);
}
