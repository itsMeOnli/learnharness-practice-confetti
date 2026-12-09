// Build into dist/. Never touches the sibling data/ folder; refuses a
// symlinked dist/ or a dist/data/ entry before deleting anything.
import { build } from 'esbuild';
import { copyFile, lstat, mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, 'dist');

async function exists(p) {
  try { return await lstat(p); } catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}
const current = await exists(out);
if (current) {
  if (current.isSymbolicLink()) throw new Error('Refusing to build into a symlinked dist/.');
  if (!current.isDirectory()) throw new Error('dist/ exists but is not a directory.');
  if (await exists(path.join(out, 'data'))) throw new Error('Refusing to build: dist/data/ exists. Plugin data belongs beside dist/, not inside it. Move it first.');
}
// canvas-confetti (ISC) requires its notice in every copy: put it on top of main.js.
const confettiLicence = (await readFile(path.join(root, 'node_modules/canvas-confetti/LICENSE'), 'utf8')).trim();
const banner = `/*! Practice Confetti — AGPL-3.0-only. Bundles canvas-confetti:\n${confettiLicence.replaceAll('*/', '* /')}\n*/`;
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await Promise.all([
  build({ entryPoints: [path.join(root, 'src/main.js')], outfile: path.join(out, 'main.js'), bundle: true, format: 'esm', platform: 'browser', target: 'es2022', logLevel: 'warning', banner: { js: banner } }),
  build({ entryPoints: [path.join(root, 'src/backend.cjs')], outfile: path.join(out, 'backend.cjs'), bundle: true, format: 'cjs', platform: 'node', target: 'node22', logLevel: 'warning' }),
  copyFile(path.join(root, 'src/manifest.json'), path.join(out, 'manifest.json')),
  copyFile(path.join(root, 'src/styles.css'), path.join(out, 'styles.css')),
]);
console.log(`Built ${out}`);
