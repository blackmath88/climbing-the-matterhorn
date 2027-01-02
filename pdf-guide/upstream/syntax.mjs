// Content syntax only. Indirect object syntax is qpdf's responsibility.
const white = c => c !== undefined && /[\0\t\n\f\r ]/.test(c);
const delimiter = c => c === undefined || white(c) || '()<>[]{}/%'.includes(c);
export function* tokenize(s, onToken) {
  let i = 0;
  const ws = () => {
    while (i < s.length) {
      if (white(s[i])) i++;
      else if (s[i] === '%') { while (i < s.length && !/[\r\n]/.test(s[i])) i++; }
      else break;
    }
  };
  function read(depth = 0) {
    if (depth > 64) throw Error('content operand nesting limit');
    ws();
    const c = s[i++];
    if (c === '(') {
      let n = 1, bytes = '';
      while (i < s.length && n) {
        let b = s[i++];
        if (b === '\\') {
          b = s[i++];
          if (b === '\r' || b === '\n') { if (b === '\r' && s[i] === '\n') i++; continue; }
          if (/[0-7]/.test(b ?? '')) {
            let oct = b;
            while (oct.length < 3 && /[0-7]/.test(s[i] ?? '')) oct += s[i++];
            bytes += String.fromCharCode(parseInt(oct, 8) & 255); continue;
          }
          bytes += ({n:'\n',r:'\r',t:'\t',b:'\b',f:'\f'})[b] ?? b ?? '';
        } else if (b === ')') { if (--n) bytes += b; }
        else if (b === '(') { n++; bytes += b; }
        else if (b === '\r') { if (s[i] === '\n') i++; bytes += '\n'; }
        else bytes += b;
      }
      if (n) throw Error('unterminated literal string');
      return Buffer.from(bytes, 'latin1');
    }
    if (c === '<' && s[i] !== '<') {
      const end = s.indexOf('>', i);
      if (end < 0) throw Error('unterminated hex string');
      let h = s.slice(i, end).replace(/[\0\t\n\f\r ]/g, ''); i = end + 1;
      if (!/^[\da-f]*$/i.test(h)) throw Error('invalid hex string');
      if (h.length % 2) h += '0';
      return Buffer.from(h, 'hex');
    }
    if (c === '[' || (c === '<' && s[i++] === '<')) {
      const ary = c === '[', out = ary ? [] : Object.create(null);
      for (;;) {
        ws();
        if (ary ? s[i] === ']' : s.startsWith('>>', i)) { i += ary ? 1 : 2; return out; }
        if (i >= s.length) throw Error('unterminated array or dictionary');
        const k = read(depth + 1);
        if (ary) out.push(k);
        else {
          if (typeof k !== 'string' || !k.startsWith('/')) throw Error('invalid dictionary key');
          out[k] = read(depth + 1);
        }
      }
    }
    if (c === undefined || ('<>]){}'.includes(c))) throw Error('unexpected content delimiter');
    const start = i - 1;
    while (!delimiter(s[i])) i++;
    const t = s.slice(start, i);
    if (c === '/') return t.replace(/#([\da-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
    if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(t)) return Number(t);
    if (t === 'true' || t === 'false') return t === 'true';
    if (t === 'null') return null;
    return {op:t};
  }
  ws();
  while (i < s.length) {
    onToken?.(i);
    const resume=yield read();
    if(Number.isInteger(resume)&&resume>i) i=resume;
    ws();
  }
}

export function unicode(bytes) {
  if (!Buffer.isBuffer(bytes)) return '';
  if (bytes[0] === 254 && bytes[1] === 255) return be(bytes.subarray(2));
  if (bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191) return bytes.subarray(3).toString('utf8');
  // PDFDocEncoding differs from Latin-1 in the punctuation and accent blocks.
  const special = '•†‡…—–ƒ⁄‹›−‰„“”‘’‚™ﬁﬂŁŒŠŸŽıłœšž\uFFFD€';
  return Array.from(bytes, n => n >= 128 && n <= 160 ? special[n - 128]
    : n >= 24 && n <= 31 ? '˘ˇˆ˙˝˛˚˜'[n - 24] : String.fromCharCode(n)).join('');
}
export const be = bytes => bytes.length % 2 ? '\uFFFD' : Buffer.from(bytes).swap16().toString('utf16le');
export function pdfString(s) {
  if (typeof s !== 'string') return '';
  if (s.startsWith('u:')) return s.slice(2);
  if (s.startsWith('b:')) return unicode(Buffer.from(s.slice(2), 'hex'));
  return '';
}

export function cmap(source, codeBytes=null) {
  const map = new Map(), spaces = [];
  if (/\busecmap\b/.test(source)) return null;
  const numeric = b => b.readUIntBE(0, b.length);
  const valid = b => Buffer.isBuffer(b) && b.length >= 1 && b.length <= 4;
  for (const m of source.matchAll(/begin(codespacerange|bfchar|bfrange)\b([\s\S]*?)end\1\b/g)) {
    const tokens = [...tokenize(m[2])], step = m[1] === 'bfrange' ? 3 : 2;
    if (tokens.length % step) return null;
    for (let i = 0; i < tokens.length; i += step) {
      const [a,b,c] = tokens.slice(i, i + step);
      if (!valid(a)) return null;
      if (m[1] === 'bfchar') {
        if (!Buffer.isBuffer(b)) return null;
        map.set(a.toString('hex'), be(b)); continue;
      }
      if (!valid(b) || a.length !== b.length) return null;
      const lo = numeric(a), hi = numeric(b);
      if (hi < lo) return null;
      if (m[1] === 'codespacerange') { spaces.push([a.length, lo, hi]); continue; }
      if (hi - lo > 65535 || map.size > 200000) return null;
      const dest = Buffer.isBuffer(c) ? Buffer.from(c) : null;
      for (let n = lo; n <= hi; n++) {
        const src = Buffer.alloc(a.length); src.writeUIntBE(n, 0, src.length);
        const v = dest ?? c?.[n - lo];
        if (!Buffer.isBuffer(v)) return null;
        map.set(src.toString('hex'), be(v));
        if (dest) for (let j = dest.length - 1; j >= 0; j--) if (++dest[j] & 255) break;
      }
    }
  }
  if (!map.size) return null;
  const sizes = [...new Set([...map.keys()].map(k => k.length / 2))].sort((a,b) => a-b);
  return bytes => {
    const glyphs = [];
    for (let i = 0; i < bytes.length;) {
      // Bei einfachen Schriften ist ein Zeichencode immer genau ein Byte.
      // Einige Exporte deklarieren trotzdem den Zweibyte-Bereich einer CID-Schrift.
      const len = codeBytes ?? (spaces.length ? spaces.find(([n,lo,hi]) => i+n <= bytes.length &&
        bytes.readUIntBE(i,n) >= lo && bytes.readUIntBE(i,n) <= hi)?.[0]
        : sizes.find(n => map.has(bytes.subarray(i,i+n).toString('hex'))));
      if (!len || i+len>bytes.length) return null;
      const key = bytes.subarray(i, i+len).toString('hex'), text = map.get(key);
      const unreadable=text===undefined||text===''||/[\u0000\uFFFD\uFFFE\uFEFF\uD800-\uDFFF]/u.test(text);
      glyphs.push({code:parseInt(key,16),text:unreadable?'[nicht lesbar]':text,unreadable}); i+=len;
    }
    return glyphs;
  };
}
