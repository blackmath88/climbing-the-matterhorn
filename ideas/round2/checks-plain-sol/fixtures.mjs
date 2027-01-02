import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {deflateSync} from 'node:zlib';

const R=n=>n+' 0 R', refs=x=>'['+x.map(R).join(' ')+']';
const str=s=>'('+s.replace(/[\\()]/g,m=>'\\'+m)+')';
export function makeFixture(index) {
  const N=2+index%4, A=[null], reserve=()=>A.push(null)-1, set=(i,v)=>(A[i]=v,i);
  const obj=v=>set(reserve(),v);
  function data(s,dict='') {
    const b=deflateSync(Buffer.from(s,'latin1'));
    return obj(Buffer.concat([Buffer.from(`<< /Length ${b.length} /Filter /FlateDecode ${dict} >>\nstream\n`),
      b,Buffer.from('\nendstream')]));
  }
  const catalog=reserve(), pagesTree=reserve(), root=reserve(), document=reserve(), nt=reserve();
  const font=obj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
  const heavy=obj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>');
  const pages=[], kids=[], leaves=[];
  const title='Vellum Kite Workshop '+(index+1);
  const info=obj('<< /Title '+str(title)+' /Author (Perplexity Computer) >>');
  const metadata=data(`<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${title}</rdf:li></rdf:Alt></dc:title></rdf:Description></rdf:RDF></x:xmpmeta>`,'/Type /Metadata /Subtype /XML');
  const display=[
    '2 x 4 = 8', 'A = B', 'Figure 2: read this label aloud.', 'AFTER THE FINAL BELL',
    'Status: blue', 'Reference 7', 'Example only', 'A (balanced) pair',
    'TWO DOORS', 'Workshop findings', 'Page labels, not notes', 'BLUE AND GREEN',
  ];
  for(let i=0;i<N;i++) {
    const p=reserve(), left=reserve(), heading=reserve(), right=reserve(), footer=reserve(), link=reserve();
    const fw=reserve(), alt=reserve();
    const stress=index>=24 ? (index-24)%4 : -1;
    const proofHead=stress===0?reserve():null, proofText=stress===0?reserve():null;
    const erratum=stress===1?reserve():null;
    const lang=index%6===1?' /Lang (fr-CH)':'';
    const bilingual='Les ateliers et les salles sont ouverts pour les groupes qui arrivent avant la fermeture.';
    const workshop=stress===0?'The deposit is refunded':stress===2?'X = 12 * N':display[index%display.length];
    const stamp='folio '+(i+1)+' / '+N;
    const nested=data(`/Span /Member BDC /Span BMC BT /F 11 Tf 14 TL 1 0 0 1 0 0 Tm [(Right \\(p${i+1}\\)) -230 (a\\142)] TJ T* (${str(index%6===1?'Les portes sont ouvertes.':'Take the eastern stair.').slice(1,-1)}) Tj ET EMC EMC`,
      '/Type /XObject /Subtype /Form /BBox [0 -30 255 20] /StructParents '+(i*4+1)+
      ' /Resources << /Font << /F '+R(font)+' >> /Properties << /Member << /MCID 0 >> >> >>');
    const outer=data('q 1 0 0 1 5 -10 cm /Nested Do Q',
      '/Type /XObject /Subtype /Form /BBox [0 -40 260 30] /Resources << /XObject << /Nested '+R(nested)+' >> >>');
    const local='/XObject << /Wrap '+R(outer)+' >>';
    const ann=obj('<< /Type /Annot /Subtype /Link /Rect [320 642 477 660] /P '+R(p)+
      ' /StructParent '+(i*4+2)+' /Border [0 0 0] /A << /S /GoTo /D ['+R(p)+' /Fit] >> >>');
    const sep=870+(index%3)*15;
    const first=data(`/Span << /MCID 1 >> BDC BT /B 22 Tf 46 ${sep} Td ${str(title+' / '+(i+1))} Tj ET EMC
/Span << /MCID 0 >> BDC /Span BMC BT /F 11 Tf 14 TL 46 685 Td (Left \\(p${i+1}\\)) Tj T* (Mind the \\163tep.) Tj ET EMC`);
    const proof=stress===0?`/Artifact << /Type /Layout >> BDC 0.94 g 31 547 548 76 re f EMC
/Span << /MCID 6 >> BDC BT /B 15 Tf 46 519 Td (Equipment pickup) Tj ET EMC
/Span << /MCID 7 >> BDC BT /F 11 Tf 46 491 Td (Bring the issued trolley to the lower ramp.) Tj ET EMC`
      :stress===1?`/Artifact << /Type /Layout >> BDC BT /F 11 Tf 46 441 Td (Last admission is at 15:00.) Tj ET EMC
/Span << /MCID 6 >> BDC BT /F 11 Tf 46 392 Td (Admission closes at 3 p.m. today.) Tj ET EMC`
      :stress===2?`/Artifact << /Type /Layout >> BDC 0.95 g 31 559 548 99 re f EMC`:'';
    const detail=stress===0?'This is our decision, not a subject heading.':stress===2?
      'X denotes the output. N represents the input. This is a source code sample.':
      index%6===1?bilingual:'A bold sample in this paragraph is not a section heading.';
    const second=data(`EMC
q 1 0 0 1 315 695 cm /Wrap Do Q
/Span << /MCID 2 >> BDC BT /F 11 Tf 320 650 Td (Return to this page) Tj ET EMC
${proof}
/Span << /MCID 3 >> BDC BT /B ${stress===0?15:19} Tf 46 598 Td ${str(workshop)} Tj ET EMC
/Span << /MCID 4 >> BDC ${stress===3?'/Span << /Lang (en-CH) >> BDC ':''}BT /F ${stress===0?11:10} Tf 46 ${stress===0?570:573} Td ${str(stress===3?'Please keep your numbered entry slip with you until you have been called into the next room after the announcement, or leave it with the desk.':detail)} Tj ET ${stress===3?'EMC ':''}EMC
/Artifact << /Type /Layout >> BDC 0.6 0.2 0.7 rg 45 784 32 4 re f EMC
/Artifact << /Type /Pagination /Subtype /Footer >> BDC BT /F 11 Tf 46 39 Td ${str(stamp)} Tj ET EMC
/Span << /MCID 5 >> BDC BT /F 11 Tf 46 92 Td (Collection instructions for the last group.) Tj ET EMC`);
    // This intermediate /Pages node, not the page, supplies the resource dictionary.
    const branch=obj('<< /Type /Pages /Parent '+R(pagesTree)+' /Kids ['+R(p)+'] /Count 1 /Resources << /Font << /F '+
      R(font)+' /B '+R(heavy)+' >> '+local+' >> >>');
    set(p,'<< /Type /Page /Parent '+R(branch)+' /Contents '+refs([first,second])+
      ' /StructParents '+(i*4)+' /Tabs /S /Annots ['+R(ann)+'] >>');
    pages.push(branch);
    function tag(id,role,k,lang='') {
      set(id,'<< /Type /StructElem /S /'+role+' /Pg '+R(p)+' /P '+R(document)+' /K '+k+lang+' >>');
    }
    tag(heading,i?'H2':'H1','1');
    tag(left,'P','0');
    tag(right,'P','<< /Type /MCR /Stm '+R(nested)+' /Pg '+R(p)+' /MCID 0 >>',lang);
    tag(link,'Link','[2 << /Type /OBJR /Pg '+R(p)+' /Obj '+R(ann)+' >>]');
    tag(fw,stress===2?'Code':index%12===0&&stress<0?'Formula':'P','3',index%12===0&&stress<0?' /Alt (Two times four equals eight)':'');
    tag(alt,'P','4',stress===3?' /Lang (fr-CH)':lang);
    tag(footer,'P','5');
    if(proofHead){tag(proofHead,'H2','6');tag(proofText,'P','7');}
    if(erratum)tag(erratum,'P','6');
    const extra=[proofHead,proofText,erratum].filter(Boolean);
    kids.push(heading,left,right,link,fw,alt,...extra,footer);
    // A one-item indirect /Nums array and a second leaf level exercise reference resolution.
    const nums=obj('['+i*4+' '+refs([left,heading,link,fw,alt,footer,...extra])+' '+(i*4+1)+' ['+R(right)+
      '] '+(i*4+2)+' '+R(link)+']');
    const limits=' /Limits ['+i*4+' '+(i*4+2)+']';
    const leaf=obj('<< /Nums '+R(nums)+limits+' >>');
    leaves.push(obj('<< /Kids ['+R(leaf)+']'+limits+' >>'));
  }
  set(catalog,'<< /Type /Catalog /Pages '+R(pagesTree)+' /StructTreeRoot '+R(root)+
    ' /Lang (en-CH) /Metadata '+R(metadata)+' /MarkInfo << /Marked true >> /ViewerPreferences << /DisplayDocTitle true >> >>');
  set(pagesTree,'<< /Type /Pages /Count '+N+' /Kids '+refs(pages)+' /MediaBox [0 0 650 950] >>');
  set(root,'<< /Type /StructTreeRoot /K '+R(document)+' /ParentTree '+R(nt)+' /ParentTreeNextKey '+(N*4)+' >>');
  set(nt,'<< /Kids '+refs(leaves)+' >>');
  set(document,'<< /Type /StructElem /S /Document /P '+R(root)+' /K '+refs(kids)+' >>');
  const out=[Buffer.from('%PDF-1.7\n%\xb5\xb5\xb5\xb5\n','latin1')], positions=[0];
  let offset=out[0].length;
  for(let i=1;i<A.length;i++){
    positions.push(offset);
    const block=Buffer.concat([Buffer.from(i+' 0 obj\n'),Buffer.from(A[i]),Buffer.from('\nendobj\n')]);
    out.push(block);offset+=block.length;
  }
  out.push(Buffer.from('xref\n0 '+A.length+'\n0000000000 65535 f \n'+positions.slice(1).map(p=>String(p).padStart(10,'0')+' 00000 n \n').join('')+
    'trailer\n<< /Size '+A.length+' /Root '+R(catalog)+' /Info '+R(info)+' >>\nstartxref\n'+offset+'\n%%EOF\n'));
  return Buffer.concat(out);
}
export function generateFixtures(dir,count=32) {
  mkdirSync(dir,{recursive:true});
  const tmp=mkdtempSync(join(tmpdir(),'matterhorn-fixtures-'));
  try {
    return Array.from({length:count},(_,i)=>{
      const input=join(tmp,'raw.pdf'), file=resolve(dir,'layout-'+String(i+1).padStart(2,'0')+'.pdf');
      writeFileSync(input,makeFixture(i));
      execFileSync('qpdf',['--object-streams=generate','--stream-data=compress',input,file]);
      return file;
    });
  } finally {rmSync(tmp,{recursive:true,force:true});}
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  if(process.argv.length!==3) throw Error('Usage: node fixtures.mjs OUTDIR');
  console.log(`Generated ${generateFixtures(process.argv[2]).length} PDFs`);
}
