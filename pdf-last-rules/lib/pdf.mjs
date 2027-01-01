import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lexer, pdfDictValue, pdfArrayValue } from './syntax.mjs';

export const ref = x => typeof x === 'string' && /^\d+ \d+ R$/.test(x);
export const dict = x => x != null && typeof x === 'object' && !Array.isArray(x);
export const name = x => typeof x === 'string' && (x.startsWith('/') || x.startsWith('n:/'));
export const string = x => typeof x === 'string' && /^[bu]:/.test(x);
export const nonnull = x => x !== undefined && x !== null;
export const standard = new Set(('Document Part Art Sect Div BlockQuote Caption TOC TOCI Index NonStruct Private ' +
  'P H H1 H2 H3 H4 H5 H6 L LI Lbl LBody Table TR TH TD THead TBody TFoot ' +
  'Span Quote Note Reference BibEntry Code Link Annot Ruby Warichu RB RT RP WT WP Figure Formula Form').split(' ').map(s => '/' + s));

export class PDF {
  constructor(bytes) {
    this.bytes = bytes;
    const dir = mkdtempSync(join(tmpdir(), 'last-rules-'));
    let run;
    try {
      const path = join(dir, 'input.pdf');
      writeFileSync(path, bytes);
      run = spawnSync('qpdf', ['--suppress-recovery', '--json-output=2', '--json-stream-data=inline',
        '--decode-level=specialized', path], {encoding: 'utf8', maxBuffer: 128 * 1024 * 1024, timeout: 30000});
    } finally { rmSync(dir, {recursive: true, force: true}); }
    if (run.error?.code === 'ENOENT') throw Error('qpdf is not installed');
    if (run.error) throw Error('qpdf processing limit or execution error');
    // Code 3 means at least one warning. Preserve the graph and let each reader
    // identify unavailable evidence; qpdf was explicitly told not to reconstruct xrefs.
    if (![0, 3].includes(run.status)) throw Error('qpdf could not read the PDF without recovery (malformed, encrypted or unsupported)');
    try { [, this.objects] = JSON.parse(run.stdout).qpdf; } catch { throw Error('Invalid qpdf JSON'); }
    this.rawCatalog = this.objects.trailer?.value?.['/Root'];
    this.catalog = this.val(this.rawCatalog);
    if (!dict(this.catalog)) throw Error('Catalog unavailable');
    this.rawRoot = this.catalog['/StructTreeRoot'];
    this.root = this.val(this.rawRoot);
  }
  id(raw) { return ref(raw) ? raw : null; }
  rawToken(raw) {
    if (!ref(raw)) throw Error('Raw-token access requires an indirect object');
    this.rawCache ??= new Map();
    if (this.rawCache.has(raw)) return this.rawCache.get(raw);
    const dir=mkdtempSync(join(tmpdir(),'last-rules-'));
    try {
      const path=join(dir,'input.pdf');
      writeFileSync(path,this.bytes);
      const [n,g]=raw.split(' ');
      const run=spawnSync('qpdf',['--suppress-recovery','--show-object='+n+','+g,path],
        {maxBuffer:8*1024*1024,timeout:30000});
      if (run.error || ![0,3].includes(run.status)) throw Error('Raw object bytes unavailable');
      const l=lexer(run.stdout);
      let token=l.next();
      if(Number.isInteger(token)){
        const generation=l.next();
        if(Number.isInteger(generation)&&l.next()?.op==='R')token=token+' '+generation+' R';
      }
      this.rawCache.set(raw,token);
      return token;
    } finally { rmSync(dir,{recursive:true,force:true}); }
  }
  byteID(e) {
    const raw=e.n['/ID'], v=this.val(raw);
    if (!string(v)) return null;
    if (v.startsWith('b:')) return v.slice(2).toLowerCase();
    const resolveRaw=r=>{
      const seen=new Set();
      while(ref(r)){
        if(seen.has(r))throw Error('Circular raw PDF reference');
        seen.add(r);r=this.rawToken(r);
      }
      return r;
    };
    let x=e.anchor;
    for (const step of [...e.path,'/ID']) {
      x=resolveRaw(x);
      x=typeof step==='number'?pdfArrayValue(x,step):pdfDictValue(x,step);
    }
    x=resolveRaw(x);
    if (!Buffer.isBuffer(x)) throw Error('Exact bytes of structure element /ID unavailable');
    return x.toString('hex');
  }
  obj(raw) { return ref(raw) ? this.objects['obj:' + raw] : undefined; }
  val(raw) {
    const seen = new Set();
    while (ref(raw)) {
      if (seen.has(raw)) throw Error('Circular indirect reference');
      seen.add(raw);
      const obj = this.obj(raw);
      if (!obj) return null; // ISO 32000-1 7.3.10: undefined references denote null.
      raw = obj.stream ? obj.stream.dict : obj.value;
    }
    return raw;
  }
  get(raw, key) { return this.val(this.val(raw)?.['/' + key]); }
  stream(raw) {
    const seen = new Set();
    while (ref(raw) && !seen.has(raw)) {
      seen.add(raw);
      const obj = this.obj(raw);
      if (obj?.stream) {
        if (nonnull(this.val(obj.stream.dict['/Filter'])) || obj.stream.data == null)
          throw Error('Stream data not decoded by qpdf');
        return Buffer.from(obj.stream.data, 'base64');
      }
      raw = obj?.value;
    }
    throw Error('Expected PDF stream');
  }
  isStream(raw) {
    const seen = new Set();
    while (ref(raw) && !seen.has(raw)) {
      seen.add(raw);
      const obj = this.obj(raw);
      if (obj?.stream) return true;
      raw = obj?.value;
    }
    return false;
  }
  roleMap() {
    const m = this.get(this.root, 'RoleMap');
    if (nonnull(m) && !dict(m)) throw Error('RoleMap is not a dictionary');
    return m ?? {};
  }
  role(s) {
    if (!name(s)) return null;
    const map = this.roleMap(), seen = new Set();
    while (name(s) && !standard.has(s)) {
      if (seen.has(s)) return null;
      seen.add(s);
      s = this.val(map[s]);
    }
    return standard.has(s) ? s : null;
  }
  list(raw) {
    const value = this.val(raw);
    return Array.isArray(value) ? value : nonnull(value) ? [raw] : [];
  }
  tree(raw, kind) {
    const out = [], seen = new Set();
    const visit = r => {
      const n = this.val(r);
      if (!dict(n) || seen.has(n)) throw Error('Invalid or cyclic ' + kind + ' tree');
      seen.add(n);
      const pairs = this.get(n, kind);
      if (nonnull(pairs)) {
        if (!Array.isArray(pairs) || pairs.length % 2) throw Error('Invalid ' + kind + ' tree leaf');
        for (let i = 0; i < pairs.length; i += 2) out.push([this.val(pairs[i]), pairs[i + 1]]);
      }
      const kids = this.get(n, 'Kids');
      if (nonnull(kids)) {
        if (!Array.isArray(kids)) throw Error('Invalid tree Kids');
        for (const kid of kids) visit(kid);
      }
    };
    if (nonnull(this.val(raw))) visit(raw);
    return out;
  }
  pages() {
    if (this.pageList) return this.pageList;
    const seen = new Set(), pages = [];
    const visit = (r, inherited) => {
      const n = this.val(r);
      if (!dict(n) || seen.has(n)) throw Error('Invalid or cyclic page tree');
      seen.add(n);
      const here = {...inherited};
      for (const k of ['/Resources', '/MediaBox', '/CropBox', '/Rotate'])
        if (nonnull(this.val(n[k]))) here[k] = n[k];
      if (this.get(n, 'Type') === '/Page') {
        pages.push({raw:r, n, inherited:here, page:pages.length + 1});
      } else {
        const kids = this.get(n, 'Kids');
        if (!Array.isArray(kids)) throw Error('Missing page tree Kids');
        for (const kid of kids) visit(kid, here);
      }
    };
    visit(this.catalog['/Pages'], {});
    return this.pageList = pages;
  }
  elements() {
    if (this.elems) return this.elems;
    const elems = [], seen = new Set();
    const visit = (raw, parent, p, anchor, path) => {
      const n = this.val(raw);
      if (!dict(n) || !name(this.get(n, 'S'))) return;
      if (seen.has(n)) throw Error('Repeated or cyclic structure element');
      seen.add(n);
      const pRef = nonnull(this.val(n['/Pg'])) ? n['/Pg'] : p;
      if(ref(raw)){anchor=raw;path=[];}
      const e = {raw, n, parent, pRef, anchor,path,role:this.role(this.get(n, 'S')), kids:this.list(n['/K']), children:[]};
      elems.push(e);
      if (parent) parent.children.push(e);
      const array=Array.isArray(this.get(n,'K'));
      for (const [i,k] of e.kids.entries()) visit(k,e,pRef,anchor,[...path,'/K',...(array?[i]:[])]);
    };
    const rootAnchor=ref(this.rawRoot)?this.rawRoot:this.rawCatalog, rootPath=ref(this.rawRoot)?[]:['/StructTreeRoot'];
    const array=Array.isArray(this.get(this.root,'K'));
    for (const [i,k] of this.list(this.root?.['/K']).entries()) visit(k,null,null,rootAnchor,[...rootPath,'/K',...(array?[i]:[])]);
    return this.elems = elems;
  }
  pageOf(raw) { return raw == null ? null : this.pages().find(p => this.val(raw) === p.n)?.page ?? null; }
}
