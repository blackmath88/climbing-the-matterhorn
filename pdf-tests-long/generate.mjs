#!/usr/bin/env node
// Deterministic zero-dependency generator for pdf-exam-long (Node 20/24+, no network)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTrueTypeFont } from './lib/font.mjs';
import { renderDocumentTwin } from './lib/layout.mjs';
import { getBatch1Docs } from './docs/batch1.mjs';
import { getBatch2Docs } from './docs/batch2.mjs';
import { getBatch3Docs } from './docs/batch3.mjs';
import { getBatch4Docs } from './docs/batch4.mjs';
import { getBatch5Docs } from './docs/batch5.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function deterministicFilename(docId, isFlawed) {
  const digest = crypto
    .createHash('sha256')
    .update(`pdf-exam-long-v1:${docId}:${isFlawed ? 'variant-b' : 'variant-a'}`)
    .digest('hex');
  return `${digest.slice(0, 12)}.pdf`;
}

export function getAllDocs() {
  const docs = [
    ...getBatch1Docs(),
    ...getBatch2Docs(),
    ...getBatch3Docs(),
    ...getBatch4Docs(),
    ...getBatch5Docs(),
  ];
  return docs;
}

function main() {
  const outDirArg = process.argv[2];
  if (!outDirArg) {
    console.error('Usage: node generate.mjs OUTDIR');
    process.exit(1);
  }
  const outDir = path.resolve(outDirArg);
  fs.mkdirSync(outDir, { recursive: true });

  const fontsDir = path.join(__dirname, 'fonts');
  const fonts = {
    regular: loadTrueTypeFont(path.join(fontsDir, 'NoticeLab-Regular.ttf'), 'NoticeLab-Regular'),
    bold: loadTrueTypeFont(path.join(fontsDir, 'NoticeLab-Bold.ttf'), 'NoticeLab-Bold'),
  };

  const docs = getAllDocs();
  const keyEntries = [];

  for (const docSpec of docs) {
    for (const isFlawed of [false, true]) {
      const file = deterministicFilename(docSpec.documentId, isFlawed);
      const seed = `${docSpec.documentId}:${file}`;
      const { pdfBytes, pages, mistakes } = renderDocumentTwin({
        docSpec,
        fonts,
        applyMistakes: isFlawed,
        seed,
      });
      fs.writeFileSync(path.join(outDir, file), pdfBytes);
      keyEntries.push({
        file,
        documentId: docSpec.documentId,
        language: docSpec.language,
        pages,
        mistakes,
      });
    }
  }

  // Sort by random filename so order in key.json reveals nothing
  keyEntries.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));

  fs.writeFileSync(path.join(outDir, 'key.json'), JSON.stringify(keyEntries, null, 2) + '\n', 'utf8');
  console.log(`Generated ${keyEntries.length} PDFs (${docs.length} document pairs) in ${outDir}`);
}

main();
