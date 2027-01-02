import {writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {Writer,document as tagged} from '../../pdf-last-rules/own-tests/writer.mjs';

function document(content, cmap,encoding='/WinAnsiEncoding') {
  const w=new Writer(),cat=w.add(),pages=w.add(),page=w.add(),ref=n=>w.ref(n);
  const font=w.add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding '+encoding+
    (cmap?' /ToUnicode '+ref(w.stream(cmap)):'')+' >>');
  const stream=w.stream(content,'',true);
  w.set(cat,'<< /Type /Catalog /Pages '+ref(pages)+' >>');
  w.set(pages,'<< /Type /Pages /Count 1 /Kids ['+ref(page)+'] >>');
  w.set(page,'<< /Type /Page /Parent '+ref(pages)+' /MediaBox [0 0 200 150] /Resources << /Font << /F '+ref(font)+
    ' >> >> /Contents '+ref(stream)+' >>');
  return w.bytes(cat);
}
const text='BT /F 14 Tf 25 110 Td (Klee) Tj ET';
const out=process.argv[2]??fileURLToPath(new URL('praxis-pdfs/',import.meta.url));
mkdirSync(out,{recursive:true});
writeFileSync(join(out,'einbyte-mit-zweibyte-bereich.pdf'),document(text,`1 begincodespacerange
<0000> <FFFF>
endcodespacerange
3 beginbfchar
<4b> <004b>
<6c> <006c>
<65> <0065>
endbfchar`));
writeFileSync(join(out,'langer-pfad.pdf'),document('4 5 m\n'+'20 30 l\n'.repeat(20001)+'50 59 l S\n'+text));
writeFileSync(join(out,'markierung-ohne-tag.pdf'),document(
  '/Span << /ActualText (Kleeblatt) >> BDC '+text+' EMC\n/Artifact BMC '+text+' EMC'));
writeFileSync(join(out,'wort-in-stuecken.pdf'),document(
  'BT /F 14 Tf 25 110 Td (Kl) Tj (ee) Tj 1 0 0 1 100 110 Tm (Bach) Tj ET'));
writeFileSync(join(out,'trennstrich-als-dekoration.pdf'),tagged(c=>{
  const {w}=c,f=w.ref(w.add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>'));
  c.pagesExtras='/Resources << /Font << /F '+f+' >> >>';
  c.children.push(c.addElem('P',c.doc,'','0'));
  c.pageContent='/Artifact BMC BT /F 10 Tf 44 110 Td (-) Tj ET EMC '+
    '/P << /MCID 0 >> BDC BT /F 10 Tf 20 110 Td (Klee) Tj 0 -12 Td (blatt im Heft) Tj '+
    '0 -25 Td (Band-) Tj 0 -12 Td (ende) Tj ET EMC';
}));
writeFileSync(join(out,'weicher-trennstrich-im-tag.pdf'),tagged(c=>{
  const {w}=c,f=w.ref(w.add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>'));
  c.pagesExtras='/Resources << /Font << /F '+f+' >> >>';
  const para=w.add(), dash=c.addElem('Span',para,'/ActualText <FEFF00AD>','1');
  w.set(para,'<< /Type /StructElem /S /P /P '+w.ref(c.doc)+' /K [0 '+w.ref(dash)+' 2] >>');
  c.children.push(para);
  c.pageContent='/P << /MCID 0 >> BDC BT /F 10 Tf 20 110 Td (Klee) Tj ET EMC '+
    '/Span << /MCID 1 >> BDC BT /F 10 Tf 44 110 Td (-) Tj ET EMC '+
    '/P << /MCID 2 >> BDC BT /F 10 Tf 20 98 Td (blatt im Heft) Tj ET EMC';
}));
writeFileSync(join(out,'text-im-anmerkungsbild.pdf'),tagged(c=>{
  const {w}=c,f=w.ref(w.add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>'));
  const form=(s,res)=>w.ref(w.stream(s,'/Type /XObject /Subtype /Form /BBox [60 20 0 0] /Resources '+res));
  const inner=form('BT /F 8 Tf 2 5 Td (Feldnotiz) Tj ET','<< /Font << /F '+f+' >> >>');
  const outer=form('/Inner Do','<< /XObject << /Inner '+inner+' >> >>');
  const hidden=form('BT /F 8 Tf 2 5 Td (Verborgene Notiz) Tj ET','<< /Font << /F '+f+' >> >>');
  const annot=(ap,flag,x,field)=>w.ref(w.add('<< /Type /Annot /Subtype /Widget '+field+
    ' /F '+flag+' /Rect ['+x+' 10 '+(x+100)+' 40] /AP << /N '+ap+' >> >>'));
  // Das erste Feld hat zwei Zustände; nur /An wird gezeichnet.
  const first=annot('<< /An '+outer+' /Off '+hidden+' >>',4,10,'/FT /Btn /T (Auswahl) /V /An /AS /An');
  const second=annot(hidden,2,130,'/FT /Tx /T (Verborgene Notiz)');
  c.pageExtras='/Annots ['+first+' '+second+']';
  c.catalogExtras='/AcroForm << /Fields ['+first+' '+second+'] >>';
}));
writeFileSync(join(out,'kodierung-mit-ligatur.pdf'),document(
  'BT /F 14 Tf 25 110 Td <501f616e7a652080> Tj ET',null,
  '<< /BaseEncoding /WinAnsiEncoding /Differences [31 /f_l 128 /unbekannteGlyphe] >>'));
writeFileSync(join(out,'standardrolle-mit-kreis.pdf'),tagged(c=>{
  c.rootExtras='/RoleMap << /Document /Document /Merkmal /P /P /P >>';
  c.children.push(c.addElem('Merkmal'));
}));
writeFileSync(join(out,'mehrere-zeichenbreiten.pdf'),tagged(c=>{
  const {w}=c,g=w.ref(w.stream('500 0 d0 0 0 10 20 re f'));
  const f=w.ref(w.add('<< /Type /Font /Subtype /Type3 /FontBBox [0 0 10 20] /FontMatrix [.001 0 0 .001 0 0] '+
    '/FirstChar 65 /LastChar 67 /Widths [502 498 501] /Encoding << /Differences [65 /A /B /C] >> '+
    '/CharProcs << /A '+g+' /B '+g+' /C '+g+' >> /Resources << >> >>'));
  c.pagesExtras='/Resources << /Font << /F '+f+' >> >>';
  c.pageContent='BT /F 12 Tf (ABC) Tj ET';
}));
