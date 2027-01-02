#!/usr/bin/env node
// Deterministic generator for pdf-tests-fresh2.
// Usage: node generate.mjs OUTDIR
// Requires Node 20+/24, zero external dependencies, no network.

import fs from 'node:fs';
import path from 'node:path';
import { sha256 } from './lib/helpers.mjs';
import { buildBatch01 } from './cases/batch01.mjs';
import { buildBatch02 } from './cases/batch02.mjs';
import { buildBatch03 } from './cases/batch03.mjs';
import { buildBatch04 } from './cases/batch04.mjs';
import { buildBatch05 } from './cases/batch05.mjs';

const outDir = process.argv[2];
if (!outDir) {
  console.error('Usage: node generate.mjs OUTDIR');
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });

const batches = [
  buildBatch01,
  buildBatch02,
  buildBatch03,
  buildBatch04,
  buildBatch05,
];

const key = [];
const seenIds = new Set();

for (const buildBatch of batches) {
  const items = buildBatch();
  for (const { buffer, entry } of items) {
    if (seenIds.has(entry.id)) {
      throw new Error(`Duplicate generated ID: ${entry.id}`);
    }
    seenIds.add(entry.id);
    entry.sha256 = sha256(buffer);
    fs.writeFileSync(path.join(outDir, entry.file), buffer);
    key.push(entry);
  }
}

fs.writeFileSync(path.join(outDir, 'key.json'), JSON.stringify(key, null, 2) + '\n', 'utf8');
console.log(`Generated ${key.length} PDFs and key.json in ${outDir}`);
