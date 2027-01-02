import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Writer} from '../../pdf-last-rules/own-tests/writer.mjs';

export function praxisFixture(split) {
  const w=new Writer(), cat=w.add(), pages=w.add(), page=w.add(), tree=w.add(), tag=w.add();
  const font=w.add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
  const image=w.stream(Buffer.from([0,127,255,245]),'/Type /XObject /Subtype /Image /ColorSpace /DeviceGray /Width 2 /Height 2 /BitsPerComponent 8',true);
  const ir=w.ref(image);
  const streams=(split?['/P << ', '/MCID 0 >> BDC BT /F 14 Tf 25 110 Td ', '(Lesbarer Hinweis) Tj ET EMC\n']
    :['q 80 0 0 80 25 15 cm /I Do Q\n/P << /MCID 0 >> BDC BT /F 14 Tf 25 110 Td (Lesbarer Hinweis) Tj ET EMC\n'])
    .map(x=>w.ref(w.stream(x)));
  const ref=n=>w.ref(n);
  w.set(cat,'<< /Type /Catalog /Pages '+ref(pages)+' /StructTreeRoot '+ref(tree)+' /Lang (de) /MarkInfo << /Marked true >> >>');
  w.set(pages,'<< /Type /Pages /Count 1 /Kids ['+ref(page)+'] >>');
  w.set(page,'<< /Type /Page /Parent '+ref(pages)+' /MediaBox [0 0 200 150] /Resources << /Font << /F '+ref(font)+
    ' >> /XObject << /I '+ir+' >> >> /Contents ['+streams.join(' ')+'] >>');
  w.set(tree,'<< /Type /StructTreeRoot /K '+ref(tag)+' >>');
  w.set(tag,'<< /Type /StructElem /S /P /Pg '+ref(page)+' /P '+ref(tree)+' /K 0 >>');
  return {bytes:w.bytes(cat),image:ir};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const target=process.argv[2];
  if(!target) throw Error('Bitte einen Ausgabeordner angeben.');
  mkdirSync(target,{recursive:true});
  for(const [name,split] of [['geteilte-inhaltsstroeme',true],['bilddaten',false]])
    writeFileSync(join(target,name+'.pdf'),praxisFixture(split).bytes);
}
