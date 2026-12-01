#!/usr/bin/env node
// Measures the original bounding box of every manifest model in headless Chrome (same loaders as the lab)
// and writes src/assets/asset-dimensions.json (source units, before any normalization).
import fs from 'node:fs';
import { openBrowser, startLabServer } from './verify/cdp.mjs';

const manifest = JSON.parse(fs.readFileSync('asset-manifest.json', 'utf8'));
const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const ids = manifest.models.map((m) => m.id).filter((id) => !only || only.test(id));

const server = await startLabServer();
const page = await openBrowser();
try {
  await page.goto(server.base + '#mode=yard');
  const out = {};
  for (let i = 0; i < ids.length; i += 20) {
    Object.assign(out, await page.eval(`window.__lab.measure(${JSON.stringify(ids.slice(i, i + 20))})`, 300000));
    process.stdout.write(`\rmeasured ${Math.min(i + 20, ids.length)}/${ids.length}`);
  }
  console.log();
  const errors = Object.entries(out).filter(([, v]) => v.error);
  errors.forEach(([id, v]) => console.error(`ERROR ${id}: ${v.error}`));
  if (only) {
    for (const [id, v] of Object.entries(out)) console.log(id.padEnd(44), v.size?.join(' × ') ?? v.error, v.min ? ` minY ${v.min[1]}` : '');
  } else {
    const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync('src/assets/asset-dimensions.json', JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), units: 'source units as loaded (Kenney GLB ≈ tiles, Anker/Quaternius FBX = cm)', models: sorted }, null, 1) + '\n');
    console.log(`wrote src/assets/asset-dimensions.json (${Object.keys(out).length} models, ${errors.length} errors)`);
  }
  process.exitCode = errors.length ? 1 : 0;
} finally {
  await page.close();
  server.stop();
}
