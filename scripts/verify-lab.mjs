#!/usr/bin/env node
// Reproducible Asset Lab checks (headless Chrome over CDP, no test framework).
//   npm run verify            typecheck + browser checks + production build
//   npm run verify -- --quick browser checks only
//   npm run verify -- --shots also save review screenshots (artifacts/visual-review/phase-1.1/, not committed)
// Headless Chrome renders with SwiftShader: these checks prove behaviour, NOT real GPU or mobile performance.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { IGNORED_CONSOLE, openBrowser, startLabServer } from './verify/cdp.mjs';
import { normalize, PACK_SCALE } from '../src/assets/scale.ts';
import { packFingerprint } from './lib/pack-fingerprint.mjs';

const args = new Set(process.argv.slice(2));
const QUICK = args.has('--quick');
const SHOTS = args.has('--shots');
const SHOT_DIR = 'artifacts/visual-review/phase-1.1';

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const sameCam = (a, b) =>
  a && b && a.type === b.type && near(a.zoom, b.zoom, 1e-3 * a.zoom) &&
  a.position.every((v, i) => near(v, b.position[i], 1e-3)) && a.target.every((v, i) => near(v, b.target[i], 1e-3));
const run = (cmd) => {
  try {
    execSync(cmd, { stdio: 'pipe' });
    return [true, ''];
  } catch (e) {
    return [false, String(e.stdout ?? '') + String(e.stderr ?? '')];
  }
};

// ---------- offline: scale metadata over every measured model ----------
{
  const dims = JSON.parse(fs.readFileSync('src/assets/asset-dimensions.json', 'utf8')).models;
  const manifest = JSON.parse(fs.readFileSync('asset-manifest.json', 'utf8'));
  const issues = [];
  for (const m of manifest.models) {
    const d = dims[m.id];
    if (!d || d.error) { issues.push(`${m.id}: not measured`); continue; }
    const n = normalize(m.id, m.library, d);
    if (n.rule === 'unknown-pack') issues.push(`${m.id}: no pack factor`);
    const longest = Math.max(...n.normalizedSize);
    if (!(longest > 0.02 && longest < 45)) issues.push(`${m.id}: implausible size ${n.normalizedSize.map((v) => v.toFixed(2)).join('×')}`);
    if (m.category === 'Vehicles' && !/kart/.test(m.id)) {
      const len = Math.max(n.normalizedSize[0], n.normalizedSize[2]);
      if (len < 2.8 || len > 5.5) issues.push(`${m.id}: vehicle length ${len.toFixed(2)} m`);
    }
  }
  check('scale metadata: every model has a factor and a plausible size', !issues.length, issues.slice(0, 6).join('; '));
  check('scale metadata: all seven packs have factors', manifest.libraries.every((l) => PACK_SCALE[l.id]));
}

// ---------- offline: derived atlases exist and match their config ----------
{
  const derived = JSON.parse(fs.readFileSync('derived-assets/manifest.json', 'utf8'));
  const missing = derived.filter((d) => !fs.existsSync(d.file));
  check('derived atlases present', derived.length > 0 && !missing.length, `${derived.length} variants${missing.length ? `, missing ${missing.map((d) => d.file)}` : ''}`);
  const [ok, out] = run('git diff --quiet -- asset-library');
  check('asset-library unchanged (git: tracked originals)', ok, out.slice(0, 200));
  // Untracked files are allowed only inside explicitly approved packs whose content fingerprint is pinned.
  const approved = JSON.parse(fs.readFileSync('scripts/verify/approved-packs.json', 'utf8')).packs;
  const [, untracked] = run('git ls-files --others --exclude-standard asset-library');
  const stray = untracked.split('\n').filter((f) => f && !approved.some((p) => f.startsWith(p.dir + '/')));
  check('asset-library: no untracked files outside approved packs', !stray.length, stray.slice(0, 5).join(', '));
  const bad = approved.map((p) => ({ ...p, now: packFingerprint(p.dir) })).filter((p) => p.now.files !== p.files || p.now.sha256 !== p.sha256);
  check(`approved packs unchanged (${approved.length} pinned fingerprints)`, !bad.length, bad.map((p) => `${p.dir}: ${p.now.files} files ${p.now.sha256.slice(0, 12)}`).join('; '));
}

if (!QUICK) {
  const [ok, out] = run('npx tsc -b');
  check('typecheck (tsc -b)', ok, out.slice(0, 400));
}

// ---------- browser ----------
const server = await startLabServer();
const page = await openBrowser({ width: 1920, height: 1080 });
const lab = (expr) => page.eval(`window.__lab.${expr}`);
const act = (expr) => page.eval(`window.__lab.store.getState().${expr}`);
const shot = async (name) => SHOTS && (await page.idle(1200), await page.screenshot(path.join(SHOT_DIR, `${name}.png`)));

try {
  await page.goto(server.base + '?v=1#model=factory-kit%2Fmachine');
  await page.idle();
  const m = await lab('manifest()');
  check('manifest loads', m.libraries === 7 && m.models > 700, `${m.libraries} libraries, ${m.models} models`);

  // GLB + normalization + derived atlas on the styled look
  let s = await lab('state()');
  check('GLB loads (factory-kit/machine)', s.loaded?.meshes > 0 && !s.error, s.error ?? '');
  check('scale: Kenney factory machine 1.2×1.3×1.5 → 1.8×1.95×2.25 m', s.loaded && near(s.loaded.normalizedSize[1], 1.95, 0.01), s.loaded?.normalizedSize.map((v) => v.toFixed(2)).join('×'));
  await act(`setView('look','styled')`);
  await page.idle();
  s = await lab('state()');
  const slot = s.loaded.slots[0];
  check('styled look uses default derived atlas (scrap-yellow), original keeps colormap', /scrap-yellow/.test(slot.styledMap) && !/scrap/.test(slot.originalMap), `${slot.originalMap} / ${slot.styledMap}`);
  await act(`setPaletteVariant('scrap-orange')`);
  await page.idle();
  s = await lab('state()');
  check('palette variant switch (scrap-orange)', /scrap-orange/.test(s.loaded.slots[0].styledMap), s.loaded.slots[0].styledMap);
  await act(`setPaletteVariant('original')`);
  await page.idle();
  s = await lab('state()');
  check('palette variant "original" restores the author atlas', !/scrap/.test(s.loaded.slots[0].styledMap ?? ''), s.loaded.slots[0].styledMap);
  await act('setPaletteVariant(null)');

  // Original/Styled via the C shortcut
  const before = (await lab('state()')).view.look;
  await page.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c' }))`);
  const after = (await lab('state()')).view.look;
  check('C shortcut flips Original/Styled', before !== after, `${before} → ${after}`);

  // Units toggle + override preview
  await act('setNormalized(false)');
  await page.idle();
  check('raw source units view', (await lab('state()')).normalized === false);
  await act('setNormalized(true)');
  await act('setScale(2)');
  await act('resetModelEdits()');
  check('reset restores defaults', (await lab('state()')).paletteVariant === null);

  // FBX packs
  for (const [id, expect] of [['construction-pack/barrel-a', 0.64], ['lowpoly-cars/taxi', 1.99]]) {
    await act(`select(${JSON.stringify(id)})`);
    await page.idle();
    s = await lab('state()');
    const w = s.loaded && Math.min(s.loaded.normalizedSize[0], s.loaded.normalizedSize[2]);
    check(`FBX loads + normalizes (${id})`, s.loaded?.meshes > 0 && near(w, expect, 0.05), `width ${w?.toFixed(2)} m, rule ${s.loaded?.rule}`);
  }

  // Model switching + disposal: memory returns to the baseline after a round trip
  await act(`select('factory-kit/machine')`);
  await page.idle();
  const base = await lab('memory()');
  for (const id of ['car-kit/garbage-truck', 'construction-pack/crane', 'factory-kit/robot-arm-a', 'city-kit-industrial/building-j', 'lowpoly-cars/suv', 'factory-kit/machine']) {
    await act(`select(${JSON.stringify(id)})`);
    await page.idle(300);
  }
  await page.idle();
  const back = await lab('memory()');
  check('model switching disposes GPU resources', back.geometries === base.geometries && back.textures === base.textures, `before ${JSON.stringify(base)} after ${JSON.stringify(back)}`);

  // Screenshots 5–8: same camera, resolution and placement; Original vs Styled under Industrial Daylight
  if (SHOTS) {
    for (const [id, a, b] of [['factory-kit/hopper-high-square', '5-machinery-original', '6-machinery-recolored'], ['car-kit/garbage-truck', '7-vehicle-original', '8-vehicle-styled']]) {
      await act(`select(${JSON.stringify(id)})`);
      await page.idle();
      await act(`setView('lighting','daylight')`);
      await act(`requestCamera('iso')`);
      await act(`setView('look','original')`);
      await shot(a);
      await act(`setView('look','styled')`);
      await shot(b);
    }
  }

  // Demo yard: tab navigation vs direct URL must give the same camera
  await act(`setMode('yard')`);
  await page.idle(1500);
  const camTab = await lab('camera()');
  const yardMem = await lab('memory()');
  const keys = await page.eval(`(${JSON.stringify(['office', 'hopper', 'press', 'gantry-crane', 'loader', 'garbage-truck', 'containers', 'gate-left', 'gate-right'])})`);
  const framing = await lab(`framing(${JSON.stringify(keys)})`);
  const cropped = Object.entries(framing).filter(([, v]) => !v).map(([k]) => k);
  check('yard: important objects fully inside the initial view', !cropped.length, cropped.join(', '));
  const maps = await lab('yardMaps()');
  check('yard: styled look uses derived atlases', maps.some((n) => /scrap-/.test(n)), maps.join(', '));
  const ys = (await lab('state()')).yardStats;
  check('yard builds', ys?.instances > 50, JSON.stringify(ys));

  await page.goto(server.base + '?v=2#mode=yard');
  await page.idle(1500);
  const camUrl = await lab('camera()');
  check('yard: direct URL framing = tab framing', sameCam(camTab, camUrl), `${JSON.stringify(camTab)} vs ${JSON.stringify(camUrl)}`);
  await page.reload();
  await page.idle(1500);
  check('yard: reload gives the same framing', sameCam(camUrl, await lab('camera()')));

  // Resize: re-fit, everything still visible, and back to the same framing
  await page.resize(1280, 720);
  await page.idle(800);
  const small = await lab(`framing(${JSON.stringify(keys)})`);
  check('yard: framing after resize to 1280×720', Object.values(small).every(Boolean), JSON.stringify(await lab('camera()')));
  await page.resize(1920, 1080);
  await page.idle(800);
  check('yard: framing restored after resizing back', sameCam(camUrl, await lab('camera()')));

  if (SHOTS) {
    await act(`setView('lighting','original')`);
    await act(`setView('look','original')`);
    await shot('1-demo-yard-original');
    await act(`setView('look','styled')`);
    await shot('2-demo-yard-styled');
    await act(`setView('lighting','daylight')`);
    await shot('3-preset-industrial-daylight');
    await act(`setView('lighting','premium')`);
    await shot('4-preset-premium-stylized');
    await act(`setView('lighting','daylight')`);
  }

  // Yard → lab → yard: renderer memory returns to the level of the first (styled) build.
  // (The Original look uploads each GLB's own atlas copy, so compare like with like.)
  await act(`setMode('lab')`);
  await page.idle();
  await act(`setMode('yard')`);
  await page.idle(1500);
  const yardMem2 = await lab('memory()');
  check('yard rebuild disposes previous resources', yardMem.geometries === yardMem2.geometries && yardMem.textures === yardMem2.textures, `${JSON.stringify(yardMem)} vs ${JSON.stringify(yardMem2)}`);
  check('yard: camera identical after lab → yard', sameCam(camUrl, await lab('camera()')));

  const problems = page.problems.filter((p) => !IGNORED_CONSOLE.test(p));
  check('browser console: no errors/warnings (except known third-party notes)', !problems.length, problems.slice(0, 5).join(' | '));
} catch (e) {
  check('browser checks ran to completion', false, e.message);
} finally {
  await page.close();
  server.stop();
}

if (!QUICK) {
  const [ok, out] = run('npm run lab:build');
  check('production build (npm run lab:build)', ok, out.split('\n').filter((l) => /error/i.test(l)).slice(0, 5).join(' | '));
  if (ok) {
    const derivedCopied = JSON.parse(fs.readFileSync('derived-assets/manifest.json', 'utf8')).every((d) => fs.existsSync(path.join('dist-asset-lab', d.file)));
    check('build contains derived atlases', derivedCopied);
    const js = fs.readdirSync('dist-asset-lab/assets').filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join('dist-asset-lab/assets', f), 'utf8')).join('');
    check('build excludes dev hooks', !js.includes('__lab'));
  }
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed${SHOTS ? `; screenshots in ${SHOT_DIR}/` : ''}`);
process.exitCode = failed.length ? 1 : 0;
