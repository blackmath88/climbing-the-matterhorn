// Low-level deterministic PDF 1.7 writer supporting classic xref tables and
// PDF 1.5+ compressed object streams (/ObjStm + /XRef). Zero dependencies.

import crypto from 'node:crypto';
import zlib from 'node:zlib';

export class PdfName {
  constructor(v) { this.value = v.startsWith('/') ? v.slice(1) : v; }
}
export class PdfRef {
  constructor(num, gen = 0) { this.num = num; this.gen = gen; }
}
export class PdfRaw {
  constructor(text) { this.text = text; }
}
export class PdfHex {
  constructor(hex) { this.hex = hex; }
}
export class PdfLit {
  constructor(text) { this.text = text; }
}
export class PdfStream {
  constructor(dict, data, compress = true) {
    this.dict = dict;
    this.data = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
    this.compress = compress;
  }
}

export const name = (v) => new PdfName(v);
export const ref = (n, g = 0) => new PdfRef(n, g);
export const raw = (t) => new PdfRaw(t);
export const hex = (h) => new PdfHex(h);
export const lit = (t) => new PdfLit(t);
export const stream = (d, data, compress = true) => new PdfStream(d, data, compress);

export function utf16Hex(str) {
  // UTF-16BE with BOM FEFF — safe for all Unicode text strings in PDF
  const parts = ['FEFF'];
  for (let i = 0; i < str.length; i++) {
    parts.push(str.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0'));
  }
  return new PdfHex(parts.join(''));
}

export function pdfString(str) {
  // Use ASCII literal string if pure printable ASCII, else UTF-16BE hex
  if (/^[\x20-\x7E]*$/.test(str)) {
    return new PdfLit(str);
  }
  return utf16Hex(str);
}

function escapeName(s) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x21 || c > 0x7E || '#()<>[]{}/%'.includes(s[i])) {
      out += '#' + c.toString(16).toUpperCase().padStart(2, '0');
    } else {
      out += s[i];
    }
  }
  return '/' + out;
}

function escapeLiteral(s) {
  return '(' + s
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n') + ')';
}

export function serialize(val) {
  if (val === null || val === undefined) return 'null';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return String(val);
    return Number(val.toFixed(4)).toString();
  }
  if (typeof val === 'string') return serialize(pdfString(val));
  if (val instanceof PdfName) return escapeName(val.value);
  if (val instanceof PdfRef) return `${val.num} ${val.gen} R`;
  if (val instanceof PdfRaw) return val.text;
  if (val instanceof PdfHex) return `<${val.hex}>`;
  if (val instanceof PdfLit) return escapeLiteral(val.text);
  if (Array.isArray(val)) return '[' + val.map(serialize).join(' ') + ']';
  if (typeof val === 'object') {
    const entries = Object.entries(val).filter(([, v]) => v !== undefined);
    return '<< ' + entries.map(([k, v]) => `${escapeName(k)} ${serialize(v)}`).join(' ') + ' >>';
  }
  throw new Error(`Cannot serialize value: ${typeof val}`);
}

export function serializeStream(st) {
  const dictCopy = { ...st.dict };
  let body = st.data;
  if (st.compress && !dictCopy.Filter) {
    body = zlib.deflateSync(body, { level: 6 });
    dictCopy.Filter = name('FlateDecode');
  }
  dictCopy.Length = body.length;
  const head = Buffer.from(serialize(dictCopy) + '\nstream\n', 'ascii');
  const tail = Buffer.from('\nendstream', 'ascii');
  return Buffer.concat([head, body, tail]);
}

export class PdfWriter {
  constructor({ useObjectStreams = false, seed = 'default' } = {}) {
    this.useObjectStreams = useObjectStreams;
    this.seed = seed;
    this.objects = new Map(); // num -> value
    this.nextNum = 1;
    this.catalogRef = null;
    this.infoRef = null;
    this.uncompressedNums = new Set();
  }

  alloc() {
    const n = this.nextNum++;
    return ref(n, 0);
  }

  set(r, val, { keepUncompressed = false } = {}) {
    const num = r instanceof PdfRef ? r.num : r;
    this.objects.set(num, val);
    if (keepUncompressed) this.uncompressedNums.add(num);
    return r instanceof PdfRef ? r : ref(num, 0);
  }

  add(val, opts = {}) {
    const r = this.alloc();
    return this.set(r, val, opts);
  }

  get(r) {
    const num = r instanceof PdfRef ? r.num : r;
    return this.objects.get(num);
  }

  toBuffer() {
    const idHex = crypto.createHash('sha256').update(this.seed).digest('hex').slice(0, 32).toUpperCase();
    if (this.useObjectStreams) {
      return this._writeWithObjectStreams(idHex);
    }
    return this._writeClassic(idHex);
  }

  _writeClassic(idHex) {
    const chunks = [];
    let offset = 0;
    const push = (buf) => {
      const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf, 'ascii');
      chunks.push(b);
      offset += b.length;
    };

    push(Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n', 'latin1'));

    const nums = Array.from(this.objects.keys()).sort((a, b) => a - b);
    const maxNum = nums.length ? nums[nums.length - 1] : 0;
    const offsets = new Map();

    for (const num of nums) {
      offsets.set(num, offset);
      const val = this.objects.get(num);
      push(`${num} 0 obj\n`);
      if (val instanceof PdfStream) {
        push(serializeStream(val));
      } else {
        push(serialize(val));
      }
      push('\nendobj\n');
    }

    const xrefOffset = offset;
    push(`xref\n0 ${maxNum + 1}\n`);
    push('0000000000 65535 f \n');
    for (let n = 1; n <= maxNum; n++) {
      if (offsets.has(n)) {
        push(String(offsets.get(n)).padStart(10, '0') + ' 00000 n \n');
      } else {
        push('0000000000 65535 f \n');
      }
    }

    const trailerDict = {
      Size: maxNum + 1,
      Root: this.catalogRef,
      ID: [hex(idHex), hex(idHex)],
    };
    if (this.infoRef) trailerDict.Info = this.infoRef;

    push(`trailer\n${serialize(trailerDict)}\nstartxref\n${xrefOffset}\n%%EOF\n`);
    return Buffer.concat(chunks);
  }

  _writeWithObjectStreams(idHex) {
    // Partition objects into compressible (non-stream, non-catalog, non-keepUncompressed)
    // and direct (streams, catalog, info, keepUncompressed).
    const allNums = Array.from(this.objects.keys()).sort((a, b) => a - b);
    const directNums = [];
    const compNums = [];
    for (const num of allNums) {
      const val = this.objects.get(num);
      const isStream = val instanceof PdfStream;
      const isCatalog = this.catalogRef && this.catalogRef.num === num;
      const isInfo = this.infoRef && this.infoRef.num === num;
      if (isStream || isCatalog || isInfo || this.uncompressedNums.has(num)) {
        directNums.push(num);
      } else {
        compNums.push(num);
      }
    }

    // Group compressed objects into ObjStm batches of up to 80 objects
    const objStmEntries = []; // { stmNum, items: [{num, body}] }
    const compressedMeta = new Map(); // num -> { stmNum, idx }
    let nextFreeNum = (allNums.length ? allNums[allNums.length - 1] : 0) + 1;

    for (let i = 0; i < compNums.length; i += 80) {
      const slice = compNums.slice(i, i + 80);
      const stmNum = nextFreeNum++;
      const items = slice.map((num, idx) => {
        compressedMeta.set(num, { stmNum, idx });
        return { num, body: serialize(this.objects.get(num)) };
      });
      objStmEntries.push({ stmNum, items });
    }

    const xrefStmNum = nextFreeNum++;
    const size = xrefStmNum + 1;

    const chunks = [];
    let offset = 0;
    const push = (buf) => {
      const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf, 'ascii');
      chunks.push(b);
      offset += b.length;
    };

    push(Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n', 'latin1'));

    const directOffsets = new Map();
    for (const num of directNums) {
      directOffsets.set(num, offset);
      const val = this.objects.get(num);
      push(`${num} 0 obj\n`);
      if (val instanceof PdfStream) {
        push(serializeStream(val));
      } else {
        push(serialize(val));
      }
      push('\nendobj\n');
    }

    for (const { stmNum, items } of objStmEntries) {
      let header = '';
      let bodies = '';
      let curOff = 0;
      for (const it of items) {
        header += `${it.num} ${curOff} `;
        bodies += it.body + '\n';
        curOff += Buffer.byteLength(it.body + '\n', 'ascii');
      }
      const first = Buffer.byteLength(header, 'ascii');
      const fullData = Buffer.from(header + bodies, 'ascii');
      const stmObj = stream({
        Type: name('ObjStm'),
        N: items.length,
        First: first,
      }, fullData, true);
      directOffsets.set(stmNum, offset);
      push(`${stmNum} 0 obj\n`);
      push(serializeStream(stmObj));
      push('\nendobj\n');
    }

    // Build XRef stream (W = [1, 4, 2])
    const xrefOffset = offset;
    directOffsets.set(xrefStmNum, xrefOffset);

    const rows = Buffer.alloc(size * 7);
    // obj 0: free
    rows[0] = 0;
    rows.writeUInt32BE(0, 1);
    rows.writeUInt16BE(65535, 5);

    for (let n = 1; n < size; n++) {
      const base = n * 7;
      if (directOffsets.has(n)) {
        rows[base] = 1;
        rows.writeUInt32BE(directOffsets.get(n), base + 1);
        rows.writeUInt16BE(0, base + 5);
      } else if (compressedMeta.has(n)) {
        const m = compressedMeta.get(n);
        rows[base] = 2;
        rows.writeUInt32BE(m.stmNum, base + 1);
        rows.writeUInt16BE(m.idx, base + 5);
      } else {
        rows[base] = 0;
        rows.writeUInt32BE(0, base + 1);
        rows.writeUInt16BE(65535, base + 5);
      }
    }

    const xrefDict = {
      Type: name('XRef'),
      Size: size,
      W: [1, 4, 2],
      Root: this.catalogRef,
      ID: [hex(idHex), hex(idHex)],
    };
    if (this.infoRef) xrefDict.Info = this.infoRef;

    const xrefStm = stream(xrefDict, rows, true);
    push(`${xrefStmNum} 0 obj\n`);
    push(serializeStream(xrefStm));
    push('\nendobj\n');
    push(`startxref\n${xrefOffset}\n%%EOF\n`);
    return Buffer.concat(chunks);
  }
}
