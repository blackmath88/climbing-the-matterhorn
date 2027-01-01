#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTrueTypeFont } from './lib/ttf.mjs';
import { makeOpaqueId, sha256Hex } from './lib/ids.mjs';
import { allCases } from './cases/index.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));

function main() {
  const outArg = process.argv[2];
  if (!outArg) {
    console.error('Usage: node generate.mjs OUTDIR');
    process.exit(1);
  }
  const outDir = resolve(outArg);
  mkdirSync(outDir, { recursive: true });

  const fonts = {
    F1: loadTrueTypeFont(join(__dirname, 'fonts', 'NoticeLab-Regular.ttf'), 'NoticeLab-Regular'),
    F2: loadTrueTypeFont(join(__dirname, 'fonts', 'NoticeLab-Bold.ttf'), 'NoticeLab-Bold'),
  };

  const keyEntries = [];
  const usedIds = new Set();

  const registerFile = (internalKey, pdfBytes, meta) => {
    const id = makeOpaqueId(internalKey);
    if (usedIds.has(id)) {
      throw new Error(`Opaque ID collision: ${id} for ${internalKey}`);
    }
    usedIds.add(id);
    const file = `${id}.pdf`;
    writeFileSync(join(outDir, file), pdfBytes);
    keyEntries.push({
      id,
      file,
      condition: meta.condition,
      expected: meta.expected,
      control: Boolean(meta.control),
      pairId: meta.pairId ?? null,
      mechanism: meta.mechanism,
      page: meta.page,
      where: meta.where,
      why: meta.why,
      samePixels: meta.samePixels,
      alsoTriggers: meta.alsoTriggers || [],
      ambiguous: Boolean(meta.ambiguous),
      ambiguityReason: meta.ambiguityReason ?? null,
      sha256: sha256Hex(pdfBytes),
    });
  };

  for (const spec of allCases) {
    if (spec.control) {
      const bytes = spec.build(fonts, 'control');
      registerFile(`${spec.condition}-ctrl`, bytes, {
        ...spec,
        expected: 'pass',
        control: true,
        pairId: null,
        why: spec.whyPass,
        samePixels: null,
      });
    } else {
      const passBytes = spec.build(fonts, 'pass');
      const failBytes = spec.build(fonts, 'fail');
      registerFile(`${spec.pairId}-pass`, passBytes, {
        ...spec,
        expected: 'pass',
        control: false,
        why: spec.whyPass,
        samePixels: true,
      });
      registerFile(`${spec.pairId}-fail`, failBytes, {
        ...spec,
        expected: 'fail',
        control: false,
        why: spec.whyFail,
        samePixels: true,
      });
    }
  }

  // Sort key entries deterministically by opaque id so even key order doesn't leak structure
  // Wait: sorting by condition, pairId, expected makes key.json much easier for humans to read
  // while filenames themselves remain completely opaque!
  writeFileSync(join(outDir, 'key.json'), JSON.stringify(keyEntries, null, 2) + '\n', 'utf8');
  console.log(`Generated ${keyEntries.length} PDF files and key.json in ${outDir}`);
}

main();
