#!/usr/bin/env node
// scrub.mjs — copy a twin corpus, removing traces of its generator.
//
// Usage: node scrub.mjs SRC_DIR KEY.json DEST_DIR
//
// Writes every PDF from SRC_DIR into DEST_DIR with generator traces
// neutralised, plus DEST_DIR/key.json (same entries, new sha256).
//
// Every replacement is byte-for-byte the same length, so no xref offset
// moves and the file stays structurally identical:
//   1. StructElem /ID hex payloads (UTF-16 names like "note-1") → FEFF + zero bytes.
//   2. /Author hex payload "Perplexity Computer" (UTF-16 in a hex string) → "Records Office 2024".
//   3. XMP dc:creator ASCII "Perplexity Computer" → "Records Office 2024".
//   4. Fictional font family "NoticeLab…" → "SansVille…" (Bold in a BaseFont is
//      kept: boldness is a real property of the text, not a generator habit).
// PrintField /Desc values are left alone: they carry meaning for the reader,
// and no check reads them except to abstain.
//
// No AI, no network, no external programs.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const [srcDir, keyPath, destDir] = process.argv.slice(2);
if (!srcDir || !keyPath || !destDir) {
  console.error('usage: node scrub.mjs SRC_DIR KEY.json DEST_DIR');
  process.exit(2);
}

const NEUTRAL_AUTHOR = 'Records Office 2024'; // same byte length as "Perplexity Computer"
const FONT_OLD = 'NoticeLab';
const FONT_NEW = 'SansVille'; // same length as "NoticeLab"

const hexUtf16 = (s) => Buffer.from(s, 'utf16le').swap16().toString('hex').toUpperCase();
const AUTHOR_HEX_OLD = hexUtf16('Perplexity Computer');
const AUTHOR_HEX_NEW = hexUtf16(NEUTRAL_AUTHOR);

function scrub(bytes) {
  let out = Buffer.from(bytes);
  const counts = {};
  const replaceAll = (from, to, tag) => {
    let n = 0;
    for (;;) {
      const i = out.indexOf(from);
      if (i === -1) break;
      out = Buffer.concat([out.subarray(0, i), Buffer.from(to), out.subarray(i + from.length)]);
      n++;
      if (n > 5000) throw new Error('runaway replace: ' + tag);
    }
    counts[tag] = (counts[tag] || 0) + n;
  };

  // 1. StructElem /ID <FEFF …> → FEFF + zero pairs, same length.
  {
    let n = 0;
    const re = /\/ID ?<(FEFF)?([0-9A-Fa-f]*)>/g;
    out = Buffer.from(out.toString('latin1').replace(re, (_m, bom, rest) => {
      n++;
      return '/ID <' + (bom || '') + rest.replace(/[0-9A-Fa-f]/g, '0') + '>';
    }), 'latin1');
    counts.idPayloads = (counts.idPayloads || 0) + n;
  }

  // 2. hex-string /Author payload.
  replaceAll(Buffer.from(AUTHOR_HEX_OLD, 'latin1'), Buffer.from(AUTHOR_HEX_NEW, 'latin1'), 'authorHex');
  // 3. XMP creator.
  replaceAll(Buffer.from('Perplexity Computer', 'latin1'), Buffer.from(NEUTRAL_AUTHOR, 'latin1'), 'xmpAuthor');
  // 4. font family name.
  replaceAll(Buffer.from(FONT_OLD, 'latin1'), Buffer.from(FONT_NEW, 'latin1'), 'fontName');

  return { bytes: out, counts };
}

fs.mkdirSync(destDir, { recursive: true });
const key = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
let files = 0;
for (const entry of key.files) {
  const src = path.join(srcDir, entry.file);
  const raw = fs.readFileSync(src);
  const { bytes, counts } = scrub(raw);
  if (counts.authorHex + counts.xmpAuthor === 0 && entry.expected === 'pass') {
    console.error(`warning: no author trace found in ${entry.file}`);
  }
  // structural sanity: same length, qpdf-free replacement
  if (bytes.length !== raw.length) throw new Error(`length changed for ${entry.file}`);
  fs.writeFileSync(path.join(destDir, entry.file), bytes);
  entry.sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  files++;
}
fs.writeFileSync(path.join(destDir, 'key.json'), JSON.stringify(key, null, 2));
console.log(`scrubbed ${files} files into ${destDir}`);
