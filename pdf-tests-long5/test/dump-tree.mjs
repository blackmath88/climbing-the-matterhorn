#!/usr/bin/env node
import { execFileSync } from 'node:child_process';

const pdfPath = process.argv[2];
if (!pdfPath) {
  console.error('Usage: node dump-tree.mjs file.pdf');
  process.exit(1);
}

const json = JSON.parse(execFileSync('qpdf', ['--json', pdfPath], { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 }));
const objs = json.qpdf[1];

function deref(val) {
  if (typeof val === 'string' && /^\d+ 0 R$/.test(val)) {
    const key = `obj:${val}`;
    return objs[key]?.value ?? null;
  }
  return val;
}

const rootRef = json.qpdf[1].trailer.value['/Root'];
const catalog = deref(rootRef);
const strRoot = deref(catalog['/StructTreeRoot']);

console.log(`=== Tag Tree for ${pdfPath} ===`);
console.log('Catalog /Lang:', catalog['/Lang'], '| /MarkInfo:', JSON.stringify(catalog['/MarkInfo']), '| /ViewerPreferences:', JSON.stringify(catalog['/ViewerPreferences']));
if (strRoot['/RoleMap']) console.log('RoleMap:', JSON.stringify(strRoot['/RoleMap']));

function walk(refOrObj, depth = 0) {
  const indent = '  '.repeat(depth);
  if (typeof refOrObj === 'number') return;
  const obj = deref(refOrObj);
  if (!obj || typeof obj !== 'object') return;
  if (obj['/Type'] === '/MCR') return;
  if (obj['/Type'] === '/OBJR') {
    const annot = deref(obj['/Obj']);
    console.log(`${indent}[OBJR ${obj['/Obj']} Subtype=${annot?.['/Subtype']} T=${annot?.['/T'] || ''} TU=${annot?.['/TU'] || ''} Contents=${annot?.['/Contents'] || ''}]`);
    return;
  }
  const s = obj['/S'];
  if (!s) return;
  const extras = [];
  if (obj['/Lang']) extras.push(`Lang=${obj['/Lang']}`);
  if (obj['/ID']) extras.push(`ID=${obj['/ID']}`);
  if (obj['/Alt']) extras.push(`Alt="${String(obj['/Alt']).slice(0, 50)}"`);
  if (obj['/ActualText']) extras.push(`ActualText="${obj['/ActualText']}"`);
  if (obj['/A']) extras.push(`A=${JSON.stringify(obj['/A'])}`);
  console.log(`${indent}<${s.slice(1)}>${extras.length ? ' ' + extras.join(' ') : ''}`);
  const k = obj['/K'];
  if (Array.isArray(k)) {
    for (const child of k) walk(child, depth + 1);
  } else if (k !== undefined) {
    walk(k, depth + 1);
  }
}

const kRoot = strRoot['/K'];
if (Array.isArray(kRoot)) kRoot.forEach((c) => walk(c, 0));
else walk(kRoot, 0);
