import { deflateSync } from 'node:zlib';
import { document,rdf } from './writer.mjs';
import { annotation } from './batch3.mjs';
import { tinySfnt } from './font-writer.mjs';
const test=(id,desc,bytes)=>[id,desc,false,bytes];
function rElem(c,role,children) {
  const {w}=c,p=w.add();
  const ks=w.add('['+children.map(v=>w.ref(c.addElem(v,p))).join(' ')+']');
  w.set(p,'<< /S /'+role+' /P '+w.ref(c.doc)+' /K '+w.ref(ks)+' >>');
  c.children.push(p);
}
function nestedNames(c,prop) {
  const {w}=c,place=(s)=>w.ref(w.add(s));
  const pic=w.stream('turntable','/Subtype /application#2Foctet-stream');
  const m=place('<< /S /MCD /D << /Type /Filespec /F (clip.bin) /UF (clip.bin) /EF << /F '+w.ref(pic)+' >> >> '+
    '/CT '+place('(application/octet-stream)')+' /Alt '+place('[(en) (Rotating geometry)]')+' >>');
  const r=place('<< /S /MR /C '+m+' >>');
  const ns=place('<< /Limits [<FEFF00610062> <FEFF00610062>] /Names [<FEFF00610062> '+r+'] >>');
  c.catalogExtras='/Names << /Renditions '+place('<< /Kids ['+ns+'] >>')+' >>';
  if(prop==='Alt') {
    const alt2=place('[(fr) (Geometrie)]'), sec=place('<< /S /MCS /D '+m+' /Alt '+alt2+' >>');
    const prev=place('<< /S /MR /C '+sec+' >>');
    c.catalogExtras+=' /OpenAction '+place('<< /S /Rendition /OP 4 /R '+prev+' >>');
  }
}
function twoByteFallback(c){
  const {w}=c,t=tinySfnt(2048,1025);
  const ff=w.stream(t,'/Length1 '+t.length,true);
  const fd=w.add('<< /Type /FontDescriptor /FontName /TestMica /Flags 32 /FontBBox [0 0 100 100] /ItalicAngle 0 '+
    '/Ascent 750 /Descent -250 /CapHeight 750 /StemV 70 /FontFile2 '+w.ref(ff)+' >>');
  const si='<< /Registry (Adobe) /Ordering (Identity) /Supplement 0 >>';
  const cmap=w.stream('/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo '+si+
    ' def /CMapName /TestMica-Stress def /CMapType 1 def 2 begincodespacerange <10> <7F> <8100> <81FF> endcodespacerange '+
    '1 begincidchar <8101> 400 endcidchar 1 beginnotdefrange <8100> <81FF> 1 endnotdefrange '+
    'endcmap CMapName currentdict /CMap defineresource pop end end',
    '/Type /CMap /CMapName /TestMica-Stress /CIDSystemInfo '+si,true);
  const d=w.add('<< /Type /Font /Subtype /CIDFontType2 /BaseFont /TestMica /CIDSystemInfo '+si+
    ' /FontDescriptor '+w.ref(fd)+' /CIDToGIDMap /Identity /W [1 1 501.48828125] >>');
  const f=w.add('<< /Type /Font /Subtype /Type0 /BaseFont /TestMica /Encoding '+w.ref(cmap)+' /DescendantFonts ['+w.ref(d)+'] >>');
  const gs=w.add('<< /Type /ExtGState /Font ['+w.ref(f)+' 9] >>');
  c.pagesExtras='/Resources << /ExtGState << /FontState '+w.ref(gs)+' >> >>';
  c.pageContent='q /FontState gs BT 2 2 Td [<8101> 50 <8102>] TJ ET Q';
}
export const stress=[
  test('02-003','binary-name-convergence',document(c=>{
    const {w}=c, v=w.add('/A#9C'),tail=w.add('/Span');
    c.rootExtras='/RoleMap '+w.ref(w.add('<< /B#FF '+w.ref(v)+' /C '+w.ref(v)+' /A#9C '+w.ref(tail)+' >>'));
  })),
  test('02-004','escape-and-nonstandard-heading',document(c=>{
    c.rootExtras='/RoleMap << /H#37 /H#36 /P#23 /P >>';
  })),
  test('06-002','qualified-rdf-value-and-uri-subject',document(c=>{
    c.metadata=rdf('<r:Description r:about="urn:invented:record" xmlns:q="urn:invented:schema"><pdfuaid:part r:parseType="Resource"><r:value>1</r:value><q:label>Part number</q:label></pdfuaid:part></r:Description>');
  })),
  test('09-007','nested-role-mapped-punctuation',document(c=>{
    c.rootExtras='/RoleMap << /Bundle /Ruby /Reading /RT /Brackets /RP >>';
    rElem(c,'Bundle',['RB','Brackets','Reading','Brackets']);
  })),
  test('09-008','ungrouped-inline-child',document(c=>rElem(c,'Warichu',['Span']))),
  test('17-002','indirect-alt-with-null-actualtext',document(c=>{
    const {w}=c;
    c.children.push(c.addElem('Formula',c.doc,'/ActualText null /Alt '+w.ref(w.add('(x squared)'))));
  })),
  test('19-004','indexed-ids-same-unicode-different-bytes',document(c=>{
    const {w}=c,p=w.add();
    const a=c.addElem('Note',p,'/ID (X)'),b=c.addElem('Note',p,'/ID <FEFF0058>');
    const k=w.add('['+w.ref(a)+' '+w.ref(b)+']');
    const leaf=w.add('<< /Limits [(X) <FEFF0058>] /Names [(X) '+w.ref(a)+' <FEFF0058> '+w.ref(b)+'] >>');
    c.rootExtras='/IDTree << /Kids ['+w.ref(leaf)+'] >>';
    w.set(p,'<< /S /Sect /P '+w.ref(c.doc)+' /K '+w.ref(k)+' >>');
    c.children.push(p);
  })),
  test('28-002','annot-with-parent-number-tree-kids',document(c=>{
    const {w}=c;
    annotation(c,{role:'Annot',props:'/StructParent 24'});
    const k=w.add('<< /Limits [24 24] /Nums [24 '+w.ref(c.children[0])+'] >>');
    c.rootExtras='/ParentTree << /Kids ['+w.ref(k)+'] >> /ParentTreeNextKey 25';
  })),
  test('28-007','outside-effective-crop-inside-mediabox',document(c=>{
    const {w}=c; c.pagesExtras='/CropBox [0 0 10 10]';
    const ap=w.stream('/Artifact BMC 1 1 2 2 re f EMC','/Type /XObject /Subtype /Form /BBox [0 0 3 3]');
    annotation(c,{sub:'TrapNet',props:'/AP << /N '+w.ref(ap)+' >> /LastModified (D:20250101000000Z) /Version [1 0]'});
  })),
  test('28-014','deep-rendition-name-tree-with-indirect-mime',document(c=>nestedNames(c,'CT'))),
  test('28-015','two-alt-layers-and-named-rendition',document(c=>nestedNames(c,'Alt'))),
  test('28-018','flate-inline-image-under-artifact',document(c=>{
    const {w}=c;
    const b=Buffer.concat([Buffer.from('/Artifact BMC BI /W 4 /H 1 /BPC 8 /CS /G /F /Fl ID '),
      deflateSync(Buffer.from([32,69,73,32])),Buffer.from(' EI EMC')]);
    const ap=w.stream(b,'/Type /XObject /Subtype /Form /BBox [0 0 4 1]');
    annotation(c,{sub:'PrinterMark',props:'/AP << /N '+w.ref(ap)+' >>'});
  })),
  test('31-003','predefined-vertical-cmap-equal-supplement',document(c=>{
    const {w}=c,n=w.add('4');
    const fd=w.add('<< /Type /FontDescriptor /FontName /TestMica /Flags 4 /FontBBox [0 0 300 400] /ItalicAngle 0 '+
      '/Ascent 750 /Descent -250 /CapHeight 750 /StemV 70 >>');
    const cid=w.add('<< /Type /Font /Subtype /CIDFontType0 /BaseFont /TestMica /CIDSystemInfo << /Registry (Adobe) /Ordering (CNS1) /Supplement '+w.ref(n)+' >> /FontDescriptor '+w.ref(fd)+' >>');
    const t=w.add('<< /Type /Font /Subtype /Type0 /BaseFont /TestMica-UniCNS-UTF16-V /Encoding /UniCNS-UTF16-V /DescendantFonts ['+w.ref(cid)+'] >>');
    c.pagesExtras='/Resources << /Font << /Unused '+w.ref(t)+' >> >>';
  })),
  test('31-016','extgstate-non-1000-em-exact-boundary',document(twoByteFallback)),
  test('31-030','variable-length-cmap-fallback-to-real-gid',document(twoByteFallback)),
];
