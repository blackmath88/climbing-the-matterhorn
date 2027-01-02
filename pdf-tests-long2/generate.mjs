#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadFontSet } from './lib/ttf.mjs';
import { buildDoc01, meta as meta01 } from './docs/doc01.mjs';
import { buildDoc02, meta as meta02 } from './docs/doc02.mjs';
import { buildDoc03, meta as meta03 } from './docs/doc03.mjs';
import { buildDoc04, meta as meta04 } from './docs/doc04.mjs';
import { buildDoc05, meta as meta05 } from './docs/doc05.mjs';
import { buildDoc06, meta as meta06 } from './docs/doc06.mjs';
import { buildDoc07, meta as meta07 } from './docs/doc07.mjs';
import { buildDoc08, meta as meta08 } from './docs/doc08.mjs';
import { buildDoc09, meta as meta09 } from './docs/doc09.mjs';
import { buildDoc10, meta as meta10 } from './docs/doc10.mjs';
import { buildDoc11, meta as meta11 } from './docs/doc11.mjs';
import { buildDoc12, meta as meta12 } from './docs/doc12.mjs';
import { buildDoc13, meta as meta13 } from './docs/doc13.mjs';
import { buildDoc14, meta as meta14 } from './docs/doc14.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DOCUMENTS = [
  { meta: meta01, build: buildDoc01 },
  { meta: meta02, build: buildDoc02 },
  { meta: meta03, build: buildDoc03 },
  { meta: meta04, build: buildDoc04 },
  { meta: meta05, build: buildDoc05 },
  { meta: meta06, build: buildDoc06 },
  { meta: meta07, build: buildDoc07 },
  { meta: meta08, build: buildDoc08 },
  { meta: meta09, build: buildDoc09 },
  { meta: meta10, build: buildDoc10 },
  { meta: meta11, build: buildDoc11 },
  { meta: meta12, build: buildDoc12 },
  { meta: meta13, build: buildDoc13 },
  { meta: meta14, build: buildDoc14 },
];

function deterministicFileId(documentId, mode) {
  return crypto
    .createHash('sha256')
    .update(`pdf-exam-long2-id-v1:${documentId}:${mode}`)
    .digest('hex')
    .slice(0, 10);
}

function main() {
  const outDir = process.argv[2];
  if (!outDir) {
    console.error('Usage: node generate.mjs OUTDIR');
    process.exit(1);
  }
  const absOut = path.resolve(outDir);
  fs.mkdirSync(absOut, { recursive: true });

  const fontsDir = path.join(__dirname, 'fonts');
  const fonts = loadFontSet(fontsDir);

  const keyEntries = [];
  for (const { meta, build } of DOCUMENTS) {
    for (const mode of ['correct', 'flawed']) {
      const fileId = deterministicFileId(meta.documentId, mode);
      const fileName = `${fileId}.pdf`;
      const result = build(fonts, mode);
      const outPath = path.join(absOut, fileName);
      fs.writeFileSync(outPath, result.buffer);

      const sha256 = crypto.createHash('sha256').update(result.buffer).digest('hex');
      keyEntries.push({
        file: fileName,
        documentId: meta.documentId,
        language: meta.language,
        pages: result.pages,
        sha256,
        mistakes: mode === 'correct' ? [] : result.mistakes,
      });
    }
  }

  // Sort key.json by random-looking filename so order doesn't hint correct vs flawed
  keyEntries.sort((a, b) => a.file.localeCompare(b.file));
  fs.writeFileSync(path.join(absOut, 'key.json'), JSON.stringify(keyEntries, null, 2) + '\n', 'utf8');
  console.log(`Generated ${keyEntries.length} PDF files and key.json in ${absOut}`);
}

main();
