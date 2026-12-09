// Make the release ZIP: built dist/ contents at the ZIP root.
// Checks the catalog limits: no symlinks, no dist/data, ≤16 MiB per file,
// ≤48 MiB expanded, ≤16 MiB compressed, version matches the manifest.
import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MiB = 1024 * 1024;
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, 'dist');
const manifest = JSON.parse(readFileSync(path.join(dist, 'manifest.json'), 'utf8'));
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
if (manifest.version !== pkg.version) throw new Error(`package.json version ${pkg.version} does not match manifest ${manifest.version}.`);

let expanded = 0;
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name), rel = path.relative(dist, full);
    const st = lstatSync(full);
    if (st.isSymbolicLink()) throw new Error(`Refusing symlink: ${rel}`);
    if (rel === 'data' || rel.startsWith(`data${path.sep}`)) throw new Error('Refusing dist/data.');
    if (st.isDirectory()) { if (rel !== 'assets' && !rel.startsWith(`assets${path.sep}`)) throw new Error(`Only assets/ may be a folder: ${rel}`); walk(full); continue; }
    if (st.size > 16 * MiB) throw new Error(`File over 16 MiB: ${rel}`);
    expanded += st.size; files.push(rel.split(path.sep).join('/'));
  }
})(dist);
if (expanded > 48 * MiB) throw new Error('Expanded size over 48 MiB.');

const outDir = path.join(root, 'release');
mkdirSync(outDir, { recursive: true });
const zip = path.join(outDir, `${manifest.id}-v${manifest.version}.zip`);
rmSync(zip, { force: true });
execFileSync('zip', ['-X', '-q', '-D', zip, ...files], { cwd: dist });
const size = statSync(zip).size;
if (size > 16 * MiB) throw new Error('ZIP over 16 MiB.');
console.log(`${path.relative(root, zip)}  ${files.length} files, ${(size / 1024).toFixed(1)} KiB compressed, ${(expanded / 1024).toFixed(1)} KiB expanded`);
console.log(files.map(f => `  ${f}`).join('\n'));
