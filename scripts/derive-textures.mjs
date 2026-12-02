#!/usr/bin/env node
// Derived game textures (Task 006): conventional downscale of human-made CC0 Poly Haven 1K JPGs to 512² JPG
// with macOS `sips` (no new dependency). Originals in asset-library/ are only read. Colour/tint is applied at
// runtime (src/game/scene/desert.ts), so the derived files are pure resizes. Writes derived-assets/textures.json.
//   npm run textures
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SIZE = 512;
const QUALITY = 85;
const SOURCES = [
  { src: 'asset-library/polyhaven_red_sand/red_sand_diff_1k.jpg', license: 'asset-library/polyhaven_red_sand/SOURCE.txt', role: 'desert ground colour' },
  { src: 'asset-library/polyhaven_red_sand/red_sand_nor_gl_1k.jpg', license: 'asset-library/polyhaven_red_sand/SOURCE.txt', role: 'desert ground normal (OpenGL)' },
  { src: 'asset-library/polyhaven_rusty_metal_02/rusty_metal_02_diff_1k.jpg', license: 'asset-library/polyhaven_rusty_metal_02/SOURCE.txt', role: 'rust wear overlay + bale surface' },
];

const sha256 = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const sips = execFileSync('sips', ['--version']).toString().trim();
const out = [];
for (const s of SOURCES) {
  const pack = path.basename(path.dirname(s.src));
  const file = path.posix.join('derived-assets', pack, path.basename(s.src).replace('_1k.jpg', `_${SIZE}.jpg`));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  execFileSync('sips', ['-Z', String(SIZE), '-s', 'format', 'jpeg', '-s', 'formatOptions', String(QUALITY), s.src, '--out', file], { stdio: 'pipe' });
  out.push({ file, source: s.src, sourceSha256: sha256(s.src), sha256: sha256(file), bytes: fs.statSync(file).size, license: s.license, role: s.role });
  console.log(`${file}  ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
}
fs.writeFileSync(
  'derived-assets/textures.json',
  JSON.stringify({ method: `downscale to ${SIZE}² + JPEG q${QUALITY} via macOS ${sips}; no colour change`, textures: out }, null, 1) + '\n',
);
