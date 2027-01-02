import { spawnSync } from 'node:child_process';
import { createHash, createHmac } from 'node:crypto';
import { readdirSync, mkdirSync, writeFileSync, copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [repoArg, outputArg, seed] = process.argv.slice(2);
if (!repoArg || !outputArg || !seed) throw Error('Usage: node prepare.mjs REPO OUTPUT SEED');
const repo = resolve(repoArg), out = resolve(outputArg);
if (existsSync(out)) throw Error('Output already exists; refusing to overwrite the blind set');
const digest = value => createHash('sha256').update(value).digest('hex');
const blindId = (kind, value) => createHmac('sha256', seed).update(kind + '\0' + value).digest('hex').slice(0, 12);
function run(bin, args, cwd, quiet = false) {
  const res = spawnSync(bin, args, { cwd, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, stdio: quiet ? 'ignore' : 'pipe' });
  if (res.status !== 0) throw Error(bin + ' failed; details suppressed to preserve blinding');
  return res.stdout;
}
function collect(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap(e => {
    const path = join(root, e.name);
    if (e.isDirectory()) return ['.git', 'node_modules'].includes(e.name) ? [] : collect(path);
    return e.isFile() && /\.pdf$/i.test(e.name) ? [path] : [];
  });
}
const generated = mkdtempSync(join(tmpdir(), 'blind-pdf-'));
process.on('exit', () => rmSync(generated, {recursive:true, force:true}));
run(process.execPath, ['twins/generate.mjs', generated], repo, true);
const paths = collect(generated).sort();
if (paths.length !== 141) throw Error('Expected 141 newly generated PDFs, found ' + paths.length + '. Use a fresh checkout.');
function mkdir(name) { mkdirSync(join(out, name), { recursive: true, mode: name === 'sealed' ? 0o700 : 0o755 }); }
for (const name of ['sealed', 'pdf', 'render', 'pictures', 'tags']) mkdir(name);
const mapping = {};
const manifest = [];
const images = new Set();
const items = paths.map(p => ({ p, path: relative(generated, p), id: blindId('file', relative(generated, p)) }))
  .sort((a,b) => a.id.localeCompare(b.id));
if (new Set(items.map(x => x.id)).size !== items.length) throw Error('Blind ID collision');
for (const { p, path, id } of items) {
  const pdf = join(out, 'pdf', id + '.pdf');
  copyFileSync(p, pdf);
  const stem = join(out, 'render', id);
  run('pdftoppm', ['-r','120','-f','1','-l','1','-singlefile','-png',pdf,stem], out, true);
  const image = stem + '.png';
  const pixelHash = run('python', ['-c', 'from PIL import Image; import hashlib,sys; im=Image.open(sys.argv[1]).convert("RGB"); print(hashlib.sha256(str(im.size).encode()+im.tobytes()).hexdigest())', image], out).trim();
  const picture = 'p-' + pixelHash.slice(0, 12);
  if (!images.has(picture)) copyFileSync(image, join(out, 'pictures', picture + '.png'));
  images.add(picture);
  const tags = run('python', [join(here, 'tags.py'), pdf], out);
  writeFileSync(join(out, 'tags', id + '.txt'), tags);
  mapping[id] = path;
  manifest.push({id,picture});
}
writeFileSync(join(out, 'sealed', 'mapping.json'), JSON.stringify(mapping, null, 2) + '\n', {mode:0o600});
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({files:manifest.length,pictures:images.size,dpi:120}));
