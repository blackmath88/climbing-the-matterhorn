#!/usr/bin/env node
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PDF } from './lib/pdf.mjs';

const ruleURLs = readdirSync(new URL('./rules/', import.meta.url)).filter(s => /^\d{2}-\d{3}\.mjs$/.test(s)).sort();
export const conditions = ruleURLs.map(s => s.slice(0, -4));
const rules = await Promise.all(ruleURLs.map(s => import(new URL('./rules/' + s, import.meta.url))));
export function check(bytes) {
  const findings = [], abstained = [];
  let doc;
  try { doc = new PDF(bytes); } catch (e) {
    return {findings, abstained: conditions.map(condition => ({condition, why: e.message}))};
  }
  for (const [i, rule] of rules.entries()) {
    const condition = conditions[i], reasons = new Set();
    const flag = (object, page, why) => findings.push({condition, object: doc.id(object), page: page ?? null, why});
    const abstain = why => reasons.add(why);
    try { rule.default(doc, flag, abstain); } catch (e) { abstain(e.message); }
    for (const why of reasons) abstained.push({condition, why});
  }
  return {findings, abstained};
}

if (import.meta.main ?? (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])) {
  if (process.argv.length !== 3) {
    console.error('Usage: node check.mjs FILE.pdf'); process.exitCode = 2;
  } else {
    let bytes;
    try { bytes = readFileSync(process.argv[2]); } catch { process.exitCode = 2; }
    console.log(JSON.stringify(bytes ? check(bytes) : {
      findings: [], abstained: conditions.map(condition => ({condition, why: 'Cannot read input bytes'}))
    }));
  }
}
