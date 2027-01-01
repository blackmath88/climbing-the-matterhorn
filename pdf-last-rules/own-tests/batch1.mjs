import { document, rdf } from './writer.mjs';
function map(s) { return document(c => { c.rootExtras = '/RoleMap << ' + s + ' >>'; }); }
function xmp(s,zip=false) { return document(c => {c.metadata=s; c.metadataZip=zip;}); }
export const fixtures = [
  ['02-003','escaped-path',false,map('/A#2DB /C /C /Span')],
  ['02-003','case-sensitive',false,map('/zz /ZZ /ZZ /P')],
  ['02-003','escaped-self',true,map('/X#2DY /X-Y')],
  ['02-003','second-component',true,map('/A /P /Y /Z /Z /Y /Tail /Y')],
  ['02-004','heading-seven',false,map('/H7 /H6')],
  ['02-004','case-sensitive',false,map('/note /Note')],
  ['02-004','escaped-standard',true,map('/T#44 /Span')],
  ['02-004','standard-source-indirect-name',true,document(c => {c.rootExtras='/RoleMap << /WP ' +
    c.w.ref(c.w.add('/P')) + ' >>';})],
  ['06-002','utf16-cdata',false,xmp(Buffer.concat([Buffer.from([255,254]),Buffer.from(
    rdf('<r:Description r:about=""><pdfuaid:part><![CDATA[1]]></pdfuaid:part></r:Description>'),'utf16le')]),true)],
  ['06-002','numeric-attribute',false,xmp(rdf('<r:Description r:about="" pdfuaid:part="&#49;"/>'))],
  ['06-002','nested-property-decoy',true,xmp(rdf('<r:Description r:about="" xmlns:q="urn:invented:schema"><q:detail r:parseType="Resource"><pdfuaid:part>1</pdfuaid:part></q:detail></r:Description>'))],
  ['06-002','correct-namespace-wrong-part',true,xmp(rdf('<r:Description r:about="" pdfuaid:part="2"/><!-- pdfuaid:part="1" -->'))],
];
