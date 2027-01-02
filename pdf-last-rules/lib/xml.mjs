// A bounded, non-resolving XML 1.0 reader for the XMP RDF subset.
const namePattern = /^(?:[:_\p{L}][:_\p{L}\p{M}\p{N}.\-\u00b7]*)/u;
const XML = 'http://www.w3.org/XML/1998/namespace';
const bare = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
const ws = /^[\t\n\r ]*/;
const legal = c => c === 9 || c === 10 || c === 13 || c >= 32 && c <= 0xd7ff ||
  c >= 0xe000 && c <= 0xfffd || c >= 0x10000 && c <= 0x10ffff;
function entities(s) {
  return s.replace(/&([^;]*);|&/g, (_, v) => {
    if (Object.hasOwn(bare,v)) return bare[v];
    const hex = /^#x[0-9a-fA-F]+$/.test(v);
    if (!hex && !/^#\d+$/.test(v)) throw Error('Unknown XMP XML entity');
    const c = parseInt(v.slice(hex ? 2 : 1), hex ? 16 : 10);
    if (!legal(c)) throw Error('Invalid XMP XML character reference');
    return String.fromCodePoint(c);
  });
}
export function xml(bytes) {
  const [a,b,c,d] = bytes;
  let enc = 'utf-8', s;
  if ((a === 0xff && b === 0xfe && c === 0 && d === 0) || (a === 0x3c && b === 0 && c === 0 && d === 0) ||
      (a === 0 && b === 0 && c === 0xfe && d === 0xff) || (a === 0 && b === 0 && c === 0 && d === 0x3c)) {
    const le = a !== 0, bom = le ? a === 0xff : c === 0xfe;
    s = '';
    for (let i = bom ? 4 : 0; i < bytes.length; i += 4) {
      if (i + 4 > bytes.length) throw Error('Truncated UTF-32 XMP');
      const cp = le ? bytes.readUInt32LE(i) : bytes.readUInt32BE(i);
      if (!legal(cp)) throw Error('Invalid UTF-32 XMP');
      s += String.fromCodePoint(cp);
    }
  } else {
    if (a === 0xff && b === 0xfe || a === 0x3c && b === 0) enc = 'utf-16le';
    if (a === 0xfe && b === 0xff || a === 0 && b === 0x3c) enc = 'utf-16be';
    try { s = new TextDecoder(enc,{fatal:true}).decode(bytes); } catch { throw Error('XMP XML encoding unsupported or invalid'); }
  }
  s = s.replace(/\r\n?/g, '\n');
  for (const ch of s) if (!legal(ch.codePointAt(0))) throw Error('Invalid XMP XML character');
  let i = 0, root;
  const stack = [];
  const at = p => s.startsWith(p,i);
  const skip = () => { const n = ws.exec(s.slice(i))[0].length; i += n; return n; };
  const readName = () => {
    const n = namePattern.exec(s.slice(i))?.[0];
    if (!n) throw Error('Expected XMP XML name');
    i += n.length; return n;
  };
  const until = delim => {
    const j = s.indexOf(delim,i);
    if (j < 0) throw Error('Unclosed XMP XML token');
    const out = s.slice(i,j); i = j + delim.length; return out;
  };
  const split = (n, ns, attr) => {
    const p = n.split(':');
    if (p.length > 2 || p.some(x => !x || !/^[_\p{L}]/u.test(x))) throw Error('Invalid XMP XML qualified name');
    if (p.length === 1) return [attr ? '' : ns.get('') ?? '',p[0]];
    if (!ns.get(p[0])) throw Error('Undeclared XMP XML namespace');
    return [ns.get(p[0]),p[1]];
  };
  const append = t => {
    if (stack.length) stack.at(-1).text += t;
    else if (!/^[\t\n\r ]*$/.test(t)) throw Error('Text outside XMP XML root');
  };
  while (i < s.length) {
    if (at('<!--')) { i += 4; if (until('-->').includes('--')) throw Error('Invalid XMP XML comment'); }
    else if (at('<?')) { i += 2; until('?>'); }
    else if (at('<![CDATA[') && stack.length) { i += 9; append(until(']]>')); }
    else if (at('<!')) throw Error('XMP XML declarations or DTD are not resolved');
    else if (at('</')) {
      i += 2;
      const n = readName();
      skip();
      if (!at('>') || stack.pop()?.qname !== n) throw Error('Mismatched XMP XML closing tag');
      i++;
    } else if (at('<')) {
      i++;
      const qname = readName(), attributes = new Map(), p = stack.at(-1);
      const ns = new Map(p?.ns ?? [['xml',XML]]);
      let spaced = skip();
      while (!at('>') && !at('/>')) {
        if (!spaced) throw Error('Missing XMP XML separator');
        const n = readName(); skip();
        if (!at('=')) throw Error('Invalid XMP XML attribute');
        i++; skip();
        const q = s[i++];
        if (q !== '"' && q !== "'") throw Error('Invalid XMP XML attribute quoting');
        const v = until(q);
        if (v.includes('<') || attributes.has(n)) throw Error('Invalid or duplicate XMP XML attribute');
        attributes.set(n,entities(v.replace(/[\t\n\r]/g,' ')));
        spaced = skip();
      }
      for (const [n,v] of attributes) if (n === 'xmlns' || n.startsWith('xmlns:')) ns.set(n.slice(6),v);
      const [uri,local] = split(qname,ns,false), attrs = [];
      const seen = new Set();
      for (const [n,v] of attributes) if (n !== 'xmlns' && !n.startsWith('xmlns:')) {
        const [u,l] = split(n,ns,true), k = u + '\0' + l;
        if (seen.has(k)) throw Error('Duplicate expanded XMP XML attribute');
        seen.add(k); attrs.push({uri:u,local:l,value:v});
      }
      const el = {uri,local,attrs,children:[],text:'',qname,ns};
      if (p) p.children.push(el);
      else if (root) throw Error('Multiple XMP XML roots');
      else root = el;
      if (at('/>')) i += 2;
      else {
        i++;
        if (stack.length >= 256) throw Error('XMP XML nesting limit');
        stack.push(el);
      }
    } else {
      let j = s.indexOf('<',i);
      if (j < 0) j = s.length;
      const t = s.slice(i,j);
      if (t.includes(']]>')) throw Error('Invalid XMP XML character data');
      append(entities(t)); i = j;
    }
  }
  if (!root || stack.length) throw Error('Incomplete XMP XML');
  return root;
}
