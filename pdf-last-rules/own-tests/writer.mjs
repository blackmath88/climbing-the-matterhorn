import { deflateSync } from 'node:zlib';

export class Writer {
  objects = [null];
  add(v) { this.objects.push(v); return this.objects.length - 1; }
  set(i,v) { this.objects[i] = v; }
  ref(i) { return i + ' 0 R'; }
  stream(content, entries = '', zip = false) {
    let b = Buffer.isBuffer(content) ? content : Buffer.from(content,'latin1');
    if (zip) b = deflateSync(b);
    return this.add(Buffer.concat([Buffer.from('<< /Length ' + b.length + ' ' + entries +
       (zip ? ' /Filter /FlateDecode' : '') + ' >>\nstream\n','latin1'),b,Buffer.from('\nendstream')]));
  }
  bytes(root) {
    const parts = [Buffer.from('%PDF-1.7\n%\xe0\xe1\xe2\xe3\n','latin1')], offsets = [0];
    let length = parts[0].length;
    for (let i=1;i<this.objects.length;i++) {
      if (this.objects[i] == null) throw Error('Unset object ' + i);
      offsets.push(length);
      const b = Buffer.concat([Buffer.from(i + ' 0 obj\n'), Buffer.from(this.objects[i], 'latin1'), Buffer.from('\nendobj\n')]);
      parts.push(b); length += b.length;
    }
    parts.push(Buffer.from('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n' +
      offsets.slice(1).map(o => String(o).padStart(10,'0') + ' 00000 n \n').join('') +
      'trailer\n<< /Size ' + offsets.length + ' /Root ' + this.ref(root) + ' >>\nstartxref\n' + length + '\n%%EOF\n'));
    return Buffer.concat(parts);
  }
}
export const U = 'http://www.aiim.org/pdfua/ns/id/';
export const rdf = body => '<r:RDF xmlns:r="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:pdfuaid="' + U + '">' +
  body + '</r:RDF>';
export const validXmp = rdf('<r:Description r:about="" pdfuaid:part="1"/>');

export function document(edit) {
  const w = new Writer(), cat=w.add(), pages=w.add(), pc=w.add(), root=w.add(), doc=w.add();
  const ctx = {w,cat,pages,pc,root,doc, rootExtras:'', catalogExtras:'', pageExtras:'', pagesExtras:'',
    pageContent:'', pageEntry:'/MediaBox [0 0 300 300]', children:[], metadata:validXmp, metadataZip:false,
    addElem(role,parent=doc,props='',kids='') {
      return w.add('<< /Type /StructElem /S /' + role + ' /P ' + w.ref(parent) + ' ' + props +
        (kids ? ' /K ' + kids : '') + ' >>');
    },
  };
  edit(ctx);
  const meta = ctx.metadata === null ? '' : ' /Metadata ' + w.ref(w.stream(ctx.metadata,
    '/Type /Metadata /Subtype /XML',ctx.metadataZip));
  w.set(cat,'<< /Type /Catalog /Pages ' + w.ref(pages) + ' /StructTreeRoot ' + w.ref(root) +
    ' /Lang (en) /MarkInfo << /Marked true >>' + meta + ' ' + ctx.catalogExtras + ' >>');
  const res=/\/Resources(?:\s|\/|<)/.test(ctx.pageExtras+' '+ctx.pagesExtras)?'':' /Resources << >>';
  w.set(pages,'<< /Type /Pages /Count 1 /Kids ['+ w.ref(pc) + '] ' + ctx.pagesExtras + res + ' >>');
  w.set(pc,'<< /Type /Page /Parent ' + w.ref(pages) + ' ' + ctx.pageEntry + ' /Contents ' +
    w.ref(w.stream(ctx.pageContent)) + ' ' + ctx.pageExtras + ' >>');
  w.set(root,'<< /Type /StructTreeRoot /K ' + w.ref(doc) + ' ' + ctx.rootExtras + ' >>');
  w.set(doc,'<< /Type /StructElem /S /Document /P ' + w.ref(root) + ' /Pg ' + w.ref(pc) +
    ' /K [' + ctx.children.map(n=>w.ref(n)).join(' ') + '] >>');
  return w.bytes(cat);
}
