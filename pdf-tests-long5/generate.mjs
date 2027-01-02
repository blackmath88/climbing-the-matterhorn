#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

import { DOC01_META, buildDoc01 } from './docs/doc01.mjs';
import { DOC02_META, buildDoc02 } from './docs/doc02.mjs';
import { DOC03_META, buildDoc03 } from './docs/doc03.mjs';
import { DOC04_META, buildDoc04 } from './docs/doc04.mjs';
import { DOC05_META, buildDoc05 } from './docs/doc05.mjs';
import { DOC06_META, buildDoc06 } from './docs/doc06.mjs';
import { DOC07_META, buildDoc07 } from './docs/doc07.mjs';
import { DOC08_META, buildDoc08 } from './docs/doc08.mjs';
import { DOC09_META, buildDoc09 } from './docs/doc09.mjs';
import { DOC10_META, buildDoc10 } from './docs/doc10.mjs';

const DOCS = [
  { meta: DOC01_META, build: buildDoc01 },
  { meta: DOC02_META, build: buildDoc02 },
  { meta: DOC03_META, build: buildDoc03 },
  { meta: DOC04_META, build: buildDoc04 },
  { meta: DOC05_META, build: buildDoc05 },
  { meta: DOC06_META, build: buildDoc06 },
  { meta: DOC07_META, build: buildDoc07 },
  { meta: DOC08_META, build: buildDoc08 },
  { meta: DOC09_META, build: buildDoc09 },
  { meta: DOC10_META, build: buildDoc10 },
];

const outDir = process.argv[2];
if (!outDir) {
  console.error('Usage: node generate.mjs OUTDIR');
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });

const keyEntries = [];

for (const { meta, build } of DOCS) {
  for (const isFlawed of [false, true]) {
    const fileName = isFlawed ? meta.flawedFile : meta.correctFile;
    const result = build(isFlawed);
    const outPath = path.join(outDir, fileName);
    fs.writeFileSync(outPath, result.buffer);
    const sha256 = crypto.createHash('sha256').update(result.buffer).digest('hex');

    keyEntries.push({
      file: fileName,
      documentId: meta.documentId,
      language: meta.language,
      pages: result.pages,
      sha256,
      mistakes: result.mistakes,
    });
  }
}

// Sort key entries deterministically by file name so file order gives no clue about correct vs flawed
keyEntries.sort((a, b) => a.file.localeCompare(b.file));

fs.writeFileSync(
  path.join(outDir, 'key.json'),
  JSON.stringify(keyEntries, null, 2) + '\n',
  'utf8'
);

console.log(`Generated ${keyEntries.length} PDFs and key.json in ${outDir}`);
