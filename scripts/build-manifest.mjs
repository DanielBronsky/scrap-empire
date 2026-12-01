#!/usr/bin/env node
// Scans asset-library/ (read-only) and writes asset-manifest.json.
// Metadata comes only from the files themselves: License.txt, SOURCE.txt sidecars,
// file names, GLB JSON chunks and FBX node tables. Unknown fields stay null.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CATEGORIES, categorize } from './asset-categories.mjs';

const ROOT = path.resolve(process.argv[2] ?? 'asset-library');
const OUT = path.resolve(process.argv[3] ?? 'asset-manifest.json');
const MODEL_EXTS = ['glb', 'gltf', 'fbx', 'obj']; // order = preference
const SKIP_DIRS = new Set(['Previews', 'Textures', 'Blends']);

const rel = (p) => path.relative(path.dirname(OUT), p).split(path.sep).join('/');
const exists = (p) => fs.existsSync(p);
const md5 = (p) => crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex');
const slug = (s) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p, out); }
    else out.push(p);
  }
  return out;
}

// Kenney-style License.txt
function parseKenneyLicense(file) {
  if (!exists(file)) return {};
  const t = fs.readFileSync(file, 'utf8');
  const m = (re) => t.match(re)?.[1]?.trim() ?? undefined;
  const title = t.match(/^\s*(.+?)\s*\(([\d.]+)\)\s*$/m);
  return {
    name: title?.[1], version: title?.[2],
    author: m(/Created\/distributed by\s+([^(\n]+)/),
    license: m(/License:\s*\(([^)]+)\)/),
    licenseUrl: m(/(https?:\/\/creativecommons\.org\S+)/),
    creationDate: m(/Creation date:\s*(.+)/),
  };
}

// Our own sidecar (key: value), used where the original download lacks metadata.
function parseSidecar(file) {
  if (!exists(file)) return {};
  const kv = Object.fromEntries(
    fs.readFileSync(file, 'utf8').split('\n')
      .filter((l) => !l.startsWith('#') && l.includes(':'))
      .map((l) => [l.slice(0, l.indexOf(':')).trim().toLowerCase(), l.slice(l.indexOf(':') + 1).trim()]),
  );
  return {
    name: kv.name, author: kv.author, license: kv.license, licenseUrl: kv['license url'],
    sourceUrl: kv.source, downloaded: kv.downloaded, notes: kv.notes,
  };
}

function inspectGlb(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'glTF') return {};
  const j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
  let triangles = 0;
  for (const mesh of j.meshes ?? [])
    for (const p of mesh.primitives ?? []) {
      const acc = j.accessors?.[p.indices ?? p.attributes?.POSITION];
      if (acc) triangles += Math.floor(acc.count / 3);
    }
  const nodes = (j.nodes ?? []).map((n) => n.name ?? null);
  return {
    materials: [...new Set((j.materials ?? []).map((m) => m.name ?? null))],
    textures: (j.images ?? []).map((i) => i.uri ?? '<embedded>'),
    animations: (j.animations ?? []).map((a) => a.name ?? null),
    nodes, hasComponents: nodes.length > 1,
    skinned: (j.skins ?? []).length > 0, triangles,
  };
}

// Binary FBX: object names are stored as "Name\x00\x01Class".
function inspectFbx(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 18) !== 'Kaydara FBX Binary') return {};
  const names = (cls) => [...new Set(
    [...b.toString('latin1').matchAll(new RegExp(`([\\w .()-]{1,64})\\x00\\x01${cls}`, 'g'))].map((m) => m[1]),
  )];
  const textures = [...new Set([...b.toString('latin1').matchAll(/[\w ./\\-]+\.(?:png|jpe?g|tga)/gi)]
    .map((m) => m[0].split(/[\\/]/).pop()))];
  const nodes = names('Model');
  return {
    materials: names('Material'), textures, animations: names('AnimStack'),
    nodes, hasComponents: nodes.length > 1, skinned: names('Deformer').length > 0, triangles: null,
  };
}

const libraries = [];
const models = [];
const skipped = [];
const seen = new Map();

for (const dir of fs.readdirSync(ROOT).sort()) {
  const libDir = path.join(ROOT, dir);
  if (!fs.statSync(libDir).isDirectory()) continue;

  const files = walk(libDir).filter((f) => MODEL_EXTS.includes(path.extname(f).slice(1).toLowerCase())).sort();
  if (!files.length) { skipped.push({ dir, reason: 'no model files' }); continue; }

  const fp = crypto.createHash('md5').update(files.map((f) => path.basename(f) + md5(f)).join()).digest('hex');
  if (seen.has(fp)) { skipped.push({ dir, reason: `byte-identical duplicate of "${seen.get(fp)}"` }); continue; }
  seen.set(fp, dir);

  const licenseFile = walk(libDir).find((f) => path.basename(f) === 'License.txt');
  const meta = { ...parseKenneyLicense(licenseFile ?? ''), ...parseSidecar(path.join(libDir, 'SOURCE.txt')) };
  const libId = slug(dir.replace(/_\d[\d.]*$/, '').replace(/^[a-z]+_/, ''));

  const texDir = path.join(libDir, 'Models', 'Textures');
  const variations = exists(texDir) ? fs.readdirSync(texDir).filter((f) => f.endsWith('.png')).map((f) => rel(path.join(texDir, f))) : [];

  // Group files by model base name across formats.
  const byName = new Map();
  for (const f of files) {
    const ext = path.extname(f).slice(1).toLowerCase();
    const name = path.basename(f, path.extname(f)).trim();
    if (!byName.has(name)) byName.set(name, {});
    byName.get(name)[ext] = rel(f);
  }

  // group = first word of the file name, only if shared by ≥2 models (derived, not invented).
  const prefix = (n) => n.trim().toLowerCase().split(/[-\s_]/)[0];
  const prefixCount = {};
  for (const n of byName.keys()) prefixCount[prefix(n)] = (prefixCount[prefix(n)] ?? 0) + 1;

  const formatsAvailable = new Set();
  for (const [name, formats] of [...byName.entries()].sort()) {
    Object.keys(formats).forEach((f) => formatsAvailable.add(f));
    const preferred = MODEL_EXTS.find((e) => formats[e]);
    const abs = path.join(path.dirname(OUT), formats[preferred]);
    const info = preferred === 'glb' ? inspectGlb(abs) : preferred === 'fbx' ? inspectFbx(abs) : {};
    const preview = path.join(libDir, 'Previews', `${name}.png`);
    models.push({
      id: `${libId}/${slug(name)}`,
      name,
      library: libId,
      ...categorize(libId, name),
      family: prefixCount[prefix(name)] > 1 ? prefix(name) : null,
      preferredFormat: preferred,
      path: formats[preferred],
      formats,
      preview: exists(preview) ? rel(preview) : null,
      ...info,
    });
  }

  libraries.push({
    id: libId,
    dir,
    name: meta.name ?? dir,
    version: meta.version ?? null,
    author: meta.author ?? null,
    license: meta.license ?? null,
    licenseUrl: meta.licenseUrl ?? null,
    licenseFile: licenseFile ? rel(licenseFile) : null,
    sourceFile: exists(path.join(libDir, 'SOURCE.txt')) ? rel(path.join(libDir, 'SOURCE.txt')) : null,
    sourceUrl: meta.sourceUrl ?? null,
    creationDate: meta.creationDate ?? null,
    formatsAvailable: MODEL_EXTS.filter((e) => formatsAvailable.has(e)),
    textureVariations: variations,
    modelCount: byName.size,
  });
}

// Tag traits that matter for gameplay planning, from the actual node hierarchy.
for (const m of models) {
  const nodes = (m.nodes ?? []).join(' ').toLowerCase();
  if (/wheel/.test(nodes) && m.hasComponents) m.tags.push('separate-wheels');
  if (/door/.test(nodes) && m.hasComponents && m.category !== 'Buildings') m.tags.push('separate-doors');
  if (m.animations?.length) m.tags.push('animated');
}
const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, models.filter((m) => m.category === c).length]));
const manifest = { generatedAt: new Date().toISOString(), root: rel(ROOT), categories: CATEGORIES, byCategory, libraries, skipped, models };
fs.writeFileSync(OUT, JSON.stringify(manifest, null, 2));
console.log(`libraries: ${libraries.length}, models: ${models.length}, skipped: ${skipped.length}`);
console.log('by category:', JSON.stringify(byCategory));
for (const s of skipped) console.log(`  skipped ${s.dir}: ${s.reason}`);
