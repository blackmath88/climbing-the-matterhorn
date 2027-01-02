import { document } from './writer.mjs';
import {tinyCff,tinyCidCff,tinyType1,tinySfnt} from './font-writer.mjs';
const F='/Type /Font /BaseFont /TestMica ';
function fd(w,k,v) {
  return w.add('<< /Type /FontDescriptor /FontName /TestMica /Flags 32 /FontBBox [0 0 100 100] /ItalicAngle 0 '+
    '/Ascent 750 /Descent -250 /CapHeight 750 /StemV 70 /'+k+' '+w.ref(v)+' >>');
}
function simple(c,kind,width,text){
  const {w}=c;
  let key,s,sub;
  if(kind==='cff'){key='FontFile3';s=w.stream(tinyCff(),'/Subtype /Type1C',true);sub='Type1';}
  else if(kind==='type1'){
    const t=tinyType1();
    key='FontFile';s=w.stream(t.bytes,'/Length1 '+t.length1+' /Length2 '+t.length2+' /Length3 '+t.length3,true);sub='Type1';
  }else{key='FontFile2';s=w.stream(tinySfnt(),'/Length1 '+tinySfnt().length,true);sub='TrueType';}
  const d=fd(w,key,s),we=w.add('['+width+']'), e=w.add('/WinAnsiEncoding');
  const f=w.add('<< '+F+'/Subtype /'+sub+' /FontDescriptor '+w.ref(d)+' /FirstChar 65 /LastChar 65 /Widths '+w.ref(we)+
    ' /Encoding '+w.ref(e)+' >>');
  c.pagesExtras='/Resources << /Font << /F '+w.ref(f)+' >> >>';
  c.pageContent=text??'BT /F 10 Tf 10 10 Td (A) Tj ET';
}
function cmapStream(w,sup){
  const si=w.add('<< /Registry (Adobe) /Ordering (Japan1) /Supplement '+sup+' >>');
  const b='/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (Japan1) /Supplement '+sup+
    ' >> def /CMapName /TestMica-CMap def /CMapType 1 def 1 begincodespacerange <10> <7F> endcodespacerange '+
    '1 begincidchar <41> 1 endcidchar endcmap CMapName currentdict /CMap defineresource pop end end';
  return w.stream(b,'/Type /CMap /CMapName /TestMica-CMap /CIDSystemInfo '+w.ref(si),true);
}
function cid(c,e,cs,used=false){
  const {w}=c,sf=tinySfnt(),pd=fd(w,'FontFile2',w.stream(sf,'/Length1 '+sf.length,true));
  const sys=w.add('<< /Registry (Adobe) /Ordering (Japan1) /Supplement '+(cs?cs:'0')+' >>');
  const d=w.add('<< '+F+'/Subtype /CIDFontType2 /CIDSystemInfo '+w.ref(sys)+' /FontDescriptor '+w.ref(pd)+
    ' /CIDToGIDMap /Identity /DW 500 /W '+w.ref(w.add('[1 [500]]'))+' >>');
  const f=w.add('<< '+F+'/Subtype /Type0 /DescendantFonts '+w.ref(w.add('['+w.ref(d)+']'))+' /Encoding '+e+' >>');
  c.pagesExtras='/Resources << /Font << /F '+w.ref(f)+' >> >>';
  if(used)c.pageContent='BT /F 9 Tf 1 1 Td <41> Tj ET';
}
function type3(c,missing,text){
  const {w}=c,gl=w.stream('500 0 d0 0 0 10 20 re f');
  const f=w.add('<< /Type /Font /Subtype /Type3 /FontBBox [0 0 10 20] /FontMatrix [.001 0 0 .001 0 0] '+
    '/FirstChar 65 /LastChar 66 /Widths [500 500] /Encoding << /Differences [65 /A /'+(missing?'.notdef':'B')+
    '] >> /CharProcs << /A '+w.ref(gl)+' /B '+w.ref(gl)+' /.notdef '+w.ref(w.stream('500 0 d0'))+' >> /Resources << >> >>');
  c.pagesExtras='/Resources << /Font << /F '+w.ref(f)+' >> >>';
  c.pageContent=text;
}
function cidCff(c) {
  const {w}=c,f=w.stream(tinyCidCff(),'/Subtype /CIDFontType0C',true),d=fd(w,'FontFile3',f);
  const cid=w.add('<< '+F+'/Subtype /CIDFontType0 /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> '+
    '/W [7 7 501.25] /FontDescriptor '+w.ref(d)+' >>');
  const t=w.add('<< '+F+'/Subtype /Type0 /Encoding /Identity-H /DescendantFonts ['+w.ref(cid)+'] >>');
  c.pagesExtras='/Resources << /Font << /F '+w.ref(t)+' >> >>';
  c.pageContent='BT /F 10 Tf 10 10 Td <0007> Tj ET';
}
export const fixtures=[
  ['31-003','predefined-higher-supplement',false,document(c=>cid(c,'/UniJIS-UCS2-H',5))],
  ['31-003','embedded-one-byte-equal',false,document(c=>cid(c,c.w.ref(cmapStream(c.w,3)),3,true))],
  ['31-003','unused-predefined-fails',true,document(c=>cid(c,'/UniJIS-UTF16-H',4))],
  ['31-003','indirect-cid-supplement-lower',true,document(c=>cid(c,c.w.ref(cmapStream(c.w,3)),c.w.ref(c.w.add('2')),true))],
  ['31-016','cff-exact-tolerance',false,document(c=>simple(c,'cff','501'))],
  ['31-016','type1-eexec-width-match',false,document(c=>simple(c,'type1','500'))],
  ['31-016','cid-cff-width-just-over-tolerance',true,document(cidCff)],
  ['31-016','type1-embedded-advance-mismatch',true,document(c=>simple(c,'type1','498'))],
  ['31-030','unused-notdef-in-type3-differences',false,document(c=>type3(c,true,'BT /F 12 Tf [(A) 30 (A)] TJ ET'))],
  ['31-030','hidden-text-resolves-real-glyph',false,document(c=>simple(c,'tt','500','BT /F 12 Tf 3 Tr (A) Tj ET'))],
  ['31-030','type3-quote-shows-notdef',true,document(c=>type3(c,true,'BT /F 12 Tf 12 TL (B) \' ET'))],
  ['31-030','tt-invisible-unmapped-glyph',true,document(c=>simple(c,'tt','500','BT /F 12 Tf 3 Tr 0 0 (B) " ET'))],
];
