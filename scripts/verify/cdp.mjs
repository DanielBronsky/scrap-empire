// Tiny headless-Chrome driver over the DevTools protocol (no dependencies; Node ≥ 22 WebSocket).
// Starts the Asset Lab dev server (or uses BASE_URL), opens one page, collects console problems.
// NOTE: headless Chrome renders with SwiftShader (CPU). Results say nothing about real GPU/mobile performance.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

export { waitFor };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, ms, what) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const v = await fn();
      if (v) return v;
    } catch {
      /* not ready yet */
    }
    await sleep(200);
  }
  throw new Error(`timeout waiting for ${what}`);
}

/** Starts `vite --config <config>` (Asset Lab by default) on a free-ish port unless BASE_URL is set. */
export async function startLabServer(port = 5199, configFile = 'vite.lab.config.ts') {
  if (process.env.BASE_URL) return { base: process.env.BASE_URL, stop() {} };
  const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--config', configFile, '--port', String(port), '--strictPort'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  vite.stdout.on('data', (d) => (out += d));
  vite.stderr.on('data', (d) => (out += d));
  const base = `http://localhost:${port}/`;
  await waitFor(async () => (await fetch(base)).ok, 30000, `vite on ${base}\n${out}`);
  return { base, stop: () => vite.kill() };
}

/** `ready` = page expression that becomes truthy when the app's dev hooks are installed. */
export async function openBrowser({ width = 1600, height = 900, port = 9333, ready = '!!window.__lab' } = {}) {
  const chromePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
  if (!chromePath) throw new Error('Chrome not found; set CHROME_PATH');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'scrap-empire-cdp-'));
  const chrome = spawn(chromePath, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars',
    `--window-size=${width},${height}`, 'about:blank',
  ], { stdio: 'ignore' });

  const wsUrl = await waitFor(async () => {
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    return list.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
  }, 15000, 'Chrome DevTools');

  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)));
  let id = 0;
  const pending = new Map();
  const problems = [];
  const listeners = new Map(); // CDP event method → callbacks (Task 014: Fetch.requestPaused)
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
      return;
    }
    const p = msg.params;
    for (const cb of listeners.get(msg.method) ?? []) cb(p);
    if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(p.type)) {
      problems.push(`console.${p.type}: ` + p.args.map((a) => a.value ?? a.description ?? '').join(' '));
    } else if (msg.method === 'Runtime.exceptionThrown') {
      problems.push('exception: ' + (p.exceptionDetails.exception?.description ?? p.exceptionDetails.text));
    } else if (msg.method === 'Log.entryAdded' && ['error', 'warning'].includes(p.entry.level)) {
      problems.push(`log.${p.entry.level}: ${p.entry.text} ${p.entry.url ?? ''}`);
    }
  };
  const send = (method, params = {}, ms = 60000) =>
    new Promise((resolve, reject) => {
      const i = ++id;
      const t = setTimeout(() => {
        pending.delete(i);
        reject(new Error(`CDP timeout: ${method}`));
      }, ms);
      pending.set(i, (m) => {
        clearTimeout(t);
        if (m.error) reject(new Error(`${method}: ${m.error.message}`));
        else resolve(m.result);
      });
      ws.send(JSON.stringify({ id: i, method, params }));
    });

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });

  const page = {
    problems,
    send,
    /** Subscribes to a CDP event; returns the unsubscribe function. */
    on(method, cb) {
      if (!listeners.has(method)) listeners.set(method, new Set());
      listeners.get(method).add(cb);
      return () => listeners.get(method).delete(cb);
    },
    /** Evaluates an expression (awaits promises) and returns its JSON value; throws on page exceptions. */
    async eval(expression, ms) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, ms);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
    async goto(url) {
      await send('Page.navigate', { url });
      await waitFor(() => page.eval(ready), 60000, `app hooks on ${url}`);
    },
    /** Full page reload (a hash-only navigation would not restart the app). */
    async reload() {
      await send('Page.reload', { ignoreCache: false });
      await sleep(300);
      await waitFor(() => page.eval(ready), 60000, 'app hooks after reload');
    },
    async resize(w, h) {
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    },
    /** Waits until no model/yard is loading and a couple of frames have rendered. */
    async idle(extraMs = 600) {
      // Done = nothing loading AND the current view has its content (yard built / selected model loaded).
      await waitFor(
        () => page.eval(`(() => { const s = window.__lab.state();
          return !s.loading && (s.mode === 'yard' ? !!s.yardStats : !s.selectedId || s.loaded?.modelId === s.selectedId || !!s.error); })()`),
        120000,
        'loading to finish',
      );
      await page.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
      await sleep(extraMs);
    },
    async screenshot(file) {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    },
    async close() {
      ws.close();
      const exited = new Promise((r) => chrome.once('exit', r));
      chrome.kill();
      await Promise.race([exited, sleep(3000)]);
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
  return page;
}

/**
 * Console lines that are not ours and not errors: SwiftShader readback notes, the THREE.Clock deprecation
 * emitted inside @react-three/fiber, and FBXLoader's informational Z-up notice for the Anker FBX files.
 */
export const IGNORED_CONSOLE = /GPU stall due to ReadPixels|Automatic fallback to software WebGL|THREE\.Clock: This module has been deprecated|FBXLoader: You are loading an asset with a Z-UP coordinate system/;
