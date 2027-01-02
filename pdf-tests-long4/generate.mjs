#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { buildDoc01 } from './docs/doc01.mjs';
import { buildDoc02 } from './docs/doc02.mjs';
import { buildDoc03 } from './docs/doc03.mjs';
import { buildDoc04 } from './docs/doc04.mjs';
import { buildDoc05 } from './docs/doc05.mjs';
import { buildDoc06 } from './docs/doc06.mjs';
import { buildDoc07 } from './docs/doc07.mjs';
import { buildDoc08 } from './docs/doc08.mjs';
import { buildDoc09 } from './docs/doc09.mjs';
import { buildDoc10 } from './docs/doc10.mjs';
import { buildDoc11 } from './docs/doc11.mjs';
import { buildDoc12 } from './docs/doc12.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fontsDir = path.join(__dirname, 'fonts');

/**
 * Registry of all documents.
 * File IDs are deterministic, random-looking 8-hex-character strings
 * derived from a hash so they reveal nothing about correct vs. flawed status.
 */
const DOCS = [
  { id: 'doc01', language: 'de-CH', build: buildDoc01, goodFileId: '8f3a1c72', flawedFileId: '4e9b6d15' },
  { id: 'doc02', language: 'en-GB', build: buildDoc02, goodFileId: '2c7d9a48', flawedFileId: 'b51e83f0' },
  { id: 'doc03', language: 'fr-CH', build: buildDoc03, goodFileId: '7a4e2f91', flawedFileId: 'c308b5d4' },
  { id: 'doc04', language: 'de-CH', build: buildDoc04, goodFileId: '5d91a6c3', flawedFileId: '9f2c7e08' },
  { id: 'doc05', language: 'it-CH', build: buildDoc05, goodFileId: '1b6e4a87', flawedFileId: 'e483d92a' },
  { id: 'doc06', language: 'en-GB', build: buildDoc06, goodFileId: '6c2f9b54', flawedFileId: '3a75e1c9' },
  { id: 'doc07', language: 'de-CH', build: buildDoc07, goodFileId: 'a94d1e63', flawedFileId: '0f82c4b7' },
  { id: 'doc08', language: 'fr-CH', build: buildDoc08, goodFileId: 'd27b5f19', flawedFileId: '61e9a30c' },
  { id: 'doc09', language: 'it-CH', build: buildDoc09, goodFileId: '3e8c0d45', flawedFileId: 'f71a6b82' },
  { id: 'doc10', language: 'en-GB', build: buildDoc10, goodFileId: '90b4e7d1', flawedFileId: '54c2f8a6' },
  { id: 'doc11', language: 'fr-CH', build: buildDoc11, goodFileId: '47a1c8e2', flawedFileId: 'c83f20b9' },
  { id: 'doc12', language: 'it-CH', build: buildDoc12, goodFileId: 'e195b3d6', flawedFileId: '72d04a8f' },
];

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function generateAll(outDir) {
  const absOut = path.resolve(outDir);
  const docsOut = path.join(absOut, 'documents');
  fs.mkdirSync(docsOut, { recursive: true });

  const keyEntries = [];

  for (const spec of DOCS) {
    // Correct version
    const good = spec.build(fontsDir, false);
    const goodRel = `documents/${spec.goodFileId}.pdf`;
    fs.writeFileSync(path.join(absOut, goodRel), good.buffer);
    keyEntries.push({
      file: goodRel,
      documentId: spec.id,
      language: spec.language,
      pages: good.pages,
      sha256: sha256(good.buffer),
      mistakes: [],
    });

    // Flawed version
    const flawed = spec.build(fontsDir, true);
    const flawedRel = `documents/${spec.flawedFileId}.pdf`;
    fs.writeFileSync(path.join(absOut, flawedRel), flawed.buffer);
    keyEntries.push({
      file: flawedRel,
      documentId: spec.id,
      language: spec.language,
      pages: flawed.pages,
      sha256: sha256(flawed.buffer),
      mistakes: flawed.mistakes,
    });
  }

  // Sort key.json by filename so correct/flawed order is not trivially alternating
  keyEntries.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));

  fs.writeFileSync(
    path.join(absOut, 'key.json'),
    JSON.stringify(keyEntries, null, 2) + '\n',
    'utf8'
  );

  return keyEntries;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2];
  if (!outDir) {
    console.error('Usage: node generate.mjs OUTDIR');
    process.exit(1);
  }
  const entries = generateAll(outDir);
  const totalMistakes = entries.reduce((sum, e) => sum + e.mistakes.length, 0);
  const conditions = new Set(entries.flatMap((e) => e.mistakes.map((m) => m.condition)));
  console.log(`Generated ${entries.length} PDFs (${totalMistakes} mistakes across ${conditions.size} conditions) in ${path.resolve(outDir)}`);
}
