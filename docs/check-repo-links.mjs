import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, posix } from 'node:path';

// Run at the checkout root. Checks tracked source and staged additions.
// Historical, pinned Git URLs and URL fragments are not local dependencies.
export const files = () => execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0').filter(file => file && existsSync(file));

export function references(file, source) {
  const found = [];
  function collect(kind, expression, group = 1) {
    for (const match of source.matchAll(expression)) {
      found.push({ kind, target: match[group], line: source.slice(0, match.index).split('\n').length });
    }
  }
  if (/\.[cm]?[jt]sx?$/.test(file)) {
    collect('import', /\b(?:import|export)\s+(?:(?:[^;'"`]*?)\bfrom\s*)?['"](\.{1,2}\/[^'"]+)['"]|\b(?:import|require)\s*\(\s*['"](\.{1,2}\/[^'"]+)['"]/g);
    for (const hit of found.filter(hit => !hit.target)) found.splice(found.indexOf(hit), 1);
    collect('import', /\b(?:import|require)\s*\(\s*['"](\.{1,2}\/[^'"]+)['"]/g);
  }
  if (/\.md$/i.test(file)) {
    // Drop fenced examples but preserve line numbers; examples can contain placeholder paths.
    source = source.replace(/^( {0,3})(`{3,}|~{3,}).*\r?\n[\s\S]*?^\1\2[ 	]*$/gm, block => block.replace(/[^\n]/g, ' '));
    collect('markdown', /\]\(\s*<([^>]+)>[^\n)]*\)|\]\(\s*([^\s)]+)(?:\s+["'][^\n]*?["'])?\s*\)/g);
    for (const hit of found.filter(hit => !hit.target)) found.splice(found.indexOf(hit), 1);
    collect('markdown', /\]\(\s*([^\s<)]+)(?:\s+["'][^\n]*?["'])?\s*\)/g);
    collect('markdown', /^ {0,3}\[[^\]\n]+\]:\s*<?([^\s>]+)>?/gm);
  }
  return found;
}

export function localTarget(file, target) {
  if (!target || target.startsWith('#') || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target)) return null;
  const noAnchor = target.split(/[?#]/, 1)[0].replace(/\\([()])/g, '$1');
  if (!noAnchor) return null;
  let decoded;
  try { decoded = decodeURIComponent(noAnchor); } catch { decoded = noAnchor; }
  return decoded.startsWith('/') ? decoded.slice(1) : posix.normalize(posix.join(dirname(file), decoded)).replace(/\/$/, '');
}

if (import.meta.main) {
  const failures = [];
  let count = 0;
  for (const file of files().filter(file => /\.(?:md|[cm]?[jt]sx?)$/i.test(file))) {
    for (const ref of references(file, readFileSync(file, 'utf8'))) {
      const target = localTarget(file, ref.target);
      if (!target) continue;
      count++;
      const alternatives = ref.kind === 'import' ? [target, ...['.ts', '.tsx', '.js', '.mjs', '.json'].map(ext => target + ext),
        ...['.ts', '.js', '.mjs'].map(ext => target + '/index' + ext),
        ...(/\.js$/.test(target) ? [target.replace(/\.js$/, '.ts')] : [])] : [target];
      if (!alternatives.some(path => existsSync(path))) failures.push(file + ':' + ref.line + ' ' + ref.kind + ' ' + ref.target);
    }
  }
  if (failures.length) {
    console.error(failures.join('\n'));
    process.exitCode = 1;
  }
  console.log(count + ' local imports and Markdown targets checked; ' + failures.length + ' missing.');
}
