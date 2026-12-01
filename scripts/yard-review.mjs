#!/usr/bin/env node
// Task 008 review shots + render stats for the yard composition (headless Chrome, SwiftShader).
//   node scripts/yard-review.mjs before|after [--mobile]
// Output dir: REVIEW_DIR (default artifacts/visual-review/phase-2.2; task 012 uses artifacts/visual-review/task-012).
// Same game state every time: fresh save → first car parked → front-left + back-left wheels removed (on the pallet),
// default desert look, same light and camera code. Writes artifacts/visual-review/phase-2.2/<label>-desktop.png,
// optional <label>-mobile.png and <label>-stats.json. Stats are renderer counters of one frame (incl. shadow pass),
// not FPS. Use BASE_URL=http://localhost:5174/ while `npm run game` runs (Vite dev lock).
import fs from 'node:fs';
import path from 'node:path';
import { openBrowser, sleep, startLabServer, waitFor } from './verify/cdp.mjs';

const label = process.argv[2];
if (!label) throw new Error('usage: node scripts/yard-review.mjs <label> [--mobile]');
const MOBILE = process.argv.includes('--mobile');
const DIR = process.env.REVIEW_DIR ?? 'artifacts/visual-review/phase-2.2';
const W = 1280, H = 800;

const server = await startLabServer(5197, 'vite.game.config.ts');
const page = await openBrowser({ width: W, height: H, port: 9335, ready: '!!window.__game?.ready' });
const g = (expr) => page.eval(`window.__game.${expr}`);
const until = (expr, what) => waitFor(() => page.eval(`(() => { const G = window.__game; const s = G.state(); return ${expr}; })()`), 45000, what);
const frames = () => page.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const out = {};
try {
  await page.goto(server.base);
  await page.eval('localStorage.clear()');
  await page.reload();
  await g(`perform({ kind: 'receive' })`);
  await until("s.car?.stage === 'parked'", 'car parked');
  for (const w of ['wheel-front-left', 'wheel-back-left']) await g(`perform({ kind: 'wheel', wheel: '${w}' })`);
  await until('G.busy() === false', 'wheels landed');
  await sleep(3500); // let the wheel toast fade
  await frames();
  out.desktop = { viewport: [W, H], ...(await g('render()')), decor: (await g('look()')).decor };
  await page.screenshot(path.join(DIR, `${label}-desktop.png`));
  if (MOBILE) {
    await page.resize(390, 844);
    await sleep(900);
    await frames();
    out.mobile = { viewport: [390, 844], ...(await g('render()')) };
    await page.screenshot(path.join(DIR, `${label}-mobile.png`));
  }
  fs.writeFileSync(path.join(DIR, `${label}-stats.json`), JSON.stringify(out, null, 2) + '\n');
  console.log(JSON.stringify(out));
} finally {
  await page.close();
  server.stop();
}
