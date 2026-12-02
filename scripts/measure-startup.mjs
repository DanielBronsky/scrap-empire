#!/usr/bin/env node
// Task 014: reproducible startup measurement of the PRODUCTION build (dist-game/) in headless Chrome over CDP.
//   npm run game:build && node scripts/measure-startup.mjs --label after [--runs 3] [--no-gzip] [--out file.json]
// Scenarios: {fast, slow} × {cold, warm}. slow = CDP emulation 1.6 Mbit/s down, 750 kbit/s up, RTT 150 ms, CPU ×4.
// Server: tiny local static server (this script). gzip for text types (html/js/css/json) unless --no-gzip; binary
// assets (glb/fbx/png/jpg) uncompressed. Cache-Control: html no-cache, everything else max-age=3600 (warm = disk cache).
// Metrics (page clock, ms from navigation start; same definitions for any build, no app hooks needed):
//   fcp           first contentful paint (loader text/HTML)
//   firstFrame    first WebGL draw into the default framebuffer (the game's first rendered frame)
//   controls      first animation frame where firstFrame happened AND the HUD buttons (.btn) exist — the canvas
//                 picker and HUD handlers are attached by then (React effects run before R3F's first frame)
//   reqs/kb       resources (+ the HTML) finished by `controls`, and transferSize sum (bytes on the wire)
//   all*          the same after the deferred decor finished (if the build marks it) and 1.5 s of network idle
//   marks         the app's own performance marks `se:*`, if the build has them (task 014+)
// Headless Chrome renders with SwiftShader (CPU): this is NOT a real mobile GPU result.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { openBrowser, sleep, waitFor } from './verify/cdp.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const LABEL = opt('--label', 'run');
const RUNS = Number(opt('--runs', 3));
const GZIP = !argv.includes('--no-gzip');
const OUT = opt('--out', `docs/perf/startup-${LABEL}.json`);
const ONLY = opt('--only', null); // e.g. slow-cold: run one scenario (diagnostics)
const DIR = path.resolve(opt('--dir', 'dist-game'));
const W = 390, H = 844;
if (!fs.existsSync(path.join(DIR, 'game.html'))) throw new Error('dist-game/game.html missing: run npm run game:build');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.fbx': 'application/octet-stream', '.txt': 'text/plain', '.md': 'text/plain' };
const TEXT = new Set(['.html', '.js', '.css', '.json', '.txt', '.md']);
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/game.html';
  const f = path.join(DIR, path.normalize(p));
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return res.writeHead(404).end();
  const ext = path.extname(f).toLowerCase();
  let body = fs.readFileSync(f);
  const headers = { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-cache' : 'max-age=3600' };
  if (GZIP && TEXT.has(ext) && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
    body = zlib.gzipSync(body, { level: 6 });
    headers['content-encoding'] = 'gzip';
  }
  res.writeHead(200, { ...headers, 'content-length': body.length }).end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

/** Injected before any page script: timestamps the first default-framebuffer draw and the first "controls" frame. */
const PROBE = `(() => {
  const M = (window.__perf = { firstFrame: null, controls: null });
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!C) continue;
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) {
      const o = C.prototype[f];
      if (!o) continue;
      C.prototype[f] = function (...a) {
        if (M.firstFrame === null && this.getParameter(this.FRAMEBUFFER_BINDING) === null) M.firstFrame = performance.now();
        return o.apply(this, a);
      };
    }
  }
  const tick = () => {
    if (M.firstFrame !== null && document.querySelector('.btn')) M.controls = performance.now();
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();`;

const page = await openBrowser({ width: W, height: H, port: 9341, ready: 'true' });
await page.send('Network.enable');
await page.send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });

const COLLECT = `(() => {
  const M = window.__perf, nav = performance.getEntriesByType('navigation')[0];
  const res = performance.getEntriesByType('resource');
  const upTo = (t) => { const r = res.filter((e) => e.responseEnd <= t); return { reqs: r.length + 1, kb: Math.round((r.reduce((a, e) => a + e.transferSize, 0) + nav.transferSize) / 1024) }; };
  const c = upTo(M.controls), all = upTo(Infinity);
  const marks = Object.fromEntries(performance.getEntriesByType('mark').filter((m) => m.name.startsWith('se:')).map((m) => [m.name.slice(3), Math.round(m.startTime)]));
  const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null;
  const names = res.map((e) => e.name.split('/').pop());
  return { fcp: fcp && Math.round(fcp), firstFrame: Math.round(M.firstFrame), controls: Math.round(M.controls), reqs: c.reqs, kb: c.kb, allReqs: all.reqs, allKb: all.kb,
    colormapFetches: names.filter((n) => n === 'colormap.png').length, dupUrls: res.length - new Set(res.map((e) => e.name)).size, marks };
})()`;

async function load({ slow, cold }) {
  await page.send('Page.navigate', { url: 'about:blank' });
  await sleep(200);
  if (cold) {
    await page.send('Network.clearBrowserCache');
    await page.send('Storage.clearDataForOrigin', { origin: BASE.slice(0, -1), storageTypes: 'all' });
  }
  await page.send('Network.emulateNetworkConditions', slow
    ? { offline: false, latency: 150, downloadThroughput: (1.6e6 / 8), uploadThroughput: (750e3 / 8) }
    : { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await page.send('Emulation.setCPUThrottlingRate', { rate: slow ? 4 : 1 });
  await page.send('Page.navigate', { url: BASE });
  try {
    await waitFor(() => page.eval('window.__perf?.controls != null', 10000), 120000, 'controls');
  } catch (e) {
    const diag = await page
      .eval(`JSON.stringify({ perf: window.__perf, marks: performance.getEntriesByType('mark').map((m) => m.name), boot: document.getElementById('boot')?.className ?? null, canvas: !!document.querySelector('canvas'), btn: !!document.querySelector('.btn'), url: location.href })`, 10000)
      .catch((x) => 'page unresponsive: ' + x.message);
    throw new Error(`${e.message} (${slow ? 'slow' : 'fast'}-${cold ? 'cold' : 'warm'}): ${diag}`);
  }
  // builds with startup marks (task 014+): wait for the deferred decor to finish; then network idle for 1.5 s
  await waitFor(() => page.eval(`!performance.getEntriesByName('se:controls').length || performance.getEntriesByName('se:decor').length > 0`, 10000), 180000, 'decor');
  let n = -1, stable = 0;
  while (stable < 1500) {
    const m = await page.eval(`performance.getEntriesByType('resource').length`);
    stable = m === n ? stable + 250 : 0;
    n = m;
    await sleep(250);
  }
  const r = await page.eval(COLLECT);
  await page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  return r;
}

const median = (xs) => { const s = xs.filter((x) => x != null).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const scenarios = {};
try {
  for (const slow of [false, true]) {
    for (const cold of [true, false]) {
      const name = `${slow ? 'slow' : 'fast'}-${cold ? 'cold' : 'warm'}`;
      if (ONLY && ONLY !== name) continue;
      if (!cold) await load({ slow, cold: true }); // prime the cache once
      const runs = [];
      for (let i = 0; i < RUNS; i++) runs.push(await load({ slow, cold }));
      const keys = ['fcp', 'firstFrame', 'controls', 'reqs', 'kb', 'allReqs', 'allKb', 'colormapFetches'];
      const med = Object.fromEntries(keys.map((k) => [k, median(runs.map((r) => r[k]))]));
      const markKeys = [...new Set(runs.flatMap((r) => Object.keys(r.marks)))];
      med.marks = Object.fromEntries(markKeys.map((k) => [k, median(runs.map((r) => r.marks[k]))]));
      scenarios[name] = { median: med, runs: runs.map(({ marks, ...r }) => r) };
      console.log(name.padEnd(10), JSON.stringify(med));
    }
  }
} finally {
  await page.close();
  server.close();
}

const files = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : files.push(path.join(d, e.name))));
walk(DIR);
const js = files.filter((f) => f.endsWith('.js'));
const build = {
  totalKb: Math.round(files.reduce((a, f) => a + fs.statSync(f).size, 0) / 1024),
  files: files.length,
  js: js.map((f) => ({ file: path.basename(f), kb: Math.round(fs.statSync(f).size / 1024), gzipKb: Math.round(zlib.gzipSync(fs.readFileSync(f), { level: 6 }).length / 1024) })),
};
const result = {
  label: LABEL,
  date: new Date().toISOString().slice(0, 10),
  conditions: {
    build: 'production (npm run game:build → dist-game/), local static server in this script',
    httpCompression: GZIP ? 'gzip level 6 for html/js/css/json; binary assets uncompressed' : 'none',
    cache: 'html no-cache, other files max-age=3600; cold = cleared cache + storage, warm = after one priming load',
    fast: 'no throttling', slow: '1.6 Mbit/s down, 750 kbit/s up, RTT 150 ms (CDP), CPU ×4',
    viewport: `${W}×${H} CSS px, DPR 1, desktop UA`, runs: RUNS, statistic: 'median',
    renderer: 'headless Chrome + SwiftShader (CPU) — not a real mobile GPU',
  },
  build,
  scenarios,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(result, null, 1) + '\n');
console.log(`build ${build.totalKb} KB, js ${JSON.stringify(build.js)}\n→ ${OUT}`);
