#!/usr/bin/env node
// Task 015: scene visual QA (dev only; headless Chrome over CDP, SwiftShader — not a real GPU/phone).
//   BASE_URL=http://localhost:5174/ node scripts/scene-qa.mjs <label> [stage ...]
// Stages: decor (before/after deferred decor, camera stability, zone overlap), inventory, groups (contact sheets),
//   loop (full game loop with real taps), fill (test save with full piles), views (1280×800 / 390×844 / 844×390 + rotation).
// Output: artifacts/visual-review/task-015/<label>-*.png|json. Own temp browser profile; the user's save is untouched.
// Diagnostic renders use a separate camera via __game.world (dev hooks); the game camera and state are not changed.
import fs from 'node:fs';
import path from 'node:path';
import { IGNORED_CONSOLE, openBrowser, sleep, startLabServer, waitFor } from './verify/cdp.mjs';

const [label = 'run', ...stageArgs] = process.argv.slice(2);
const STAGES = new Set(stageArgs.length ? stageArgs : ['decor', 'inventory', 'groups', 'loop', 'fill', 'views']);
const DIR = 'artifacts/visual-review/task-015';
fs.mkdirSync(DIR, { recursive: true });
const out = (f) => path.join(DIR, `${label}-${f}`);
const report = {};

/** Decor files (deferred tier): held back to see the scene before decor arrives. */
const DECOR_PATTERNS = ['*nature-kit*', '*debris-*', '*suv.glb*', '*suv-luxury.glb*', '*van.glb*', '*hatchback-sports.glb*', '*truck.glb*', '*red_sand_nor*'];

const W = 1280, H = 800;
const server = await startLabServer(5196, 'vite.game.config.ts');
const page = await openBrowser({ width: W, height: H, port: 9336, ready: '!!window.__game?.ready' });
const g = (expr) => page.eval(`window.__game.${expr}`);
const until = (expr, what, ms = 45000) => waitFor(() => page.eval(`(() => { const G = window.__game; const s = G?.state?.(); return ${expr}; })()`), ms, what);
const frames = () => page.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const idle = (what) => until('G.busy() === false', what);
const saveB64 = async (file, dataUrl) => fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));

/** In-page QA helpers (installed after every load). */
const HELPERS = String.raw`(() => {
  const W = window.__game.world;
  const scene = W.root.parent;
  let mesh; W.root.traverse((o) => (mesh ??= o.isMesh ? o : undefined));
  mesh.geometry.computeBoundingBox();
  const Box3 = mesh.geometry.boundingBox.constructor;
  const V3 = W.root.position.constructor;
  const r2 = (n) => Math.round(n * 100) / 100;
  const vis = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const tag = (o) => o.userData.src ?? (o.userData.action ? 'action:' + o.userData.action.kind : null);
  const qa = {
    inventory() {
      W.root.updateMatrixWorld(true);
      return W.root.children.map((o, i) => {
        let meshes = 0, shadowCast = 0; o.traverse((m) => { if (m.isMesh && vis(m)) { meshes++; if (m.castShadow) shadowCast++; } });
        const b = new Box3().setFromObject(o, true);
        return { i, name: o.name || o.type, src: tag(o) ?? (o.isMesh ? o.geometry.type + (o.material.map ? '' : ':' + (o.material.color?.getHexString?.() ?? '')) : '(untagged)'),
          decor: !!o.userData.decor, visible: vis(o), meshes, shadowCast,
          pos: o.position.toArray().map(r2), rotY: r2(o.rotation.y), rotZ: r2(o.rotation.z), scale: o.scale.toArray().map(r2),
          min: b.isEmpty() ? null : b.min.toArray().map(r2), max: b.isEmpty() ? null : b.max.toArray().map(r2) };
      });
    },
    /** Renders labelled views into one contact sheet. view: {label, t:[x,y,z], dir:[x,y,z], half, only?: regex on src/name, hide?: regex}. */
    sheet(views, cols = 3, tw = 512) {
      const gl = W.renderer, cv = gl.domElement, aspect = cv.width / cv.height, th = Math.round(tw / aspect);
      const rows = Math.ceil(views.length / cols);
      const c2 = Object.assign(document.createElement('canvas'), { width: cols * tw, height: rows * th });
      const ctx = c2.getContext('2d');
      const cam = W.camera.clone();
      views.forEach((v, k) => {
        const hidden = [];
        if (v.only || v.hide) {
          const only = v.only && new RegExp(v.only), hide = v.hide && new RegExp(v.hide);
          for (const o of W.root.children) {
            const id = (tag(o) ?? '') + '|' + o.name;
            const keep = (!only || only.test(id) || (o.isMesh && !o.castShadow && o.receiveShadow && !o.userData.action && o.geometry.type === 'PlaneGeometry')) && !(hide && hide.test(id));
            if (!keep && o.visible) { o.visible = false; hidden.push(o); }
          }
        }
        const [tx, ty, tz] = v.t, d = new V3(...v.dir).normalize();
        cam.zoom = 1; cam.left = -v.half * aspect; cam.right = v.half * aspect; cam.top = v.half; cam.bottom = -v.half; cam.near = 0.1; cam.far = 300;
        cam.up.set(0, 1, 0); if (Math.abs(d.y) > 0.99) cam.up.set(0, 0, -1);
        cam.position.set(tx + d.x * 60, ty + d.y * 60, tz + d.z * 60); cam.lookAt(tx, ty, tz);
        cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        gl.render(scene, cam);
        ctx.drawImage(cv, (k % cols) * tw, Math.floor(k / cols) * th, tw, th);
        hidden.forEach((o) => (o.visible = true));
        ctx.font = 'bold 15px sans-serif'; ctx.fillStyle = 'rgba(0,0,0,.65)';
        const x = (k % cols) * tw, y = Math.floor(k / cols) * th;
        ctx.fillRect(x, y, ctx.measureText(v.label).width + 10, 21); ctx.fillStyle = '#fff'; ctx.fillText(v.label, x + 5, y + 16);
        ctx.strokeStyle = '#000'; ctx.strokeRect(x, y, tw, th);
      });
      return c2.toDataURL('image/png');
    },
    /** Pixels inside each active zone's screen rect that change when decor is hidden (game camera, same frame). */
    decorOverlap() {
      const gl = W.renderer, cv = gl.domElement, dpr = cv.width / cv.clientWidth;
      const grab = () => { gl.render(scene, W.camera); const c = Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height }); const x = c.getContext('2d'); x.drawImage(cv, 0, 0); return x.getImageData(0, 0, cv.width, cv.height).data; };
      const a = grab();
      const dec = W.root.children.filter((o) => o.userData.decor && o.visible);
      dec.forEach((o) => (o.visible = false));
      const b = grab();
      dec.forEach((o) => (o.visible = true));
      const r = cv.getBoundingClientRect(), res = {};
      for (const z of ['intake', 'pallet', 'press', 'skip', 'terminal']) {
        const zr = W.zoneRect(z, cv); if (!zr) continue;
        let n = 0, tot = 0;
        const x0 = Math.max(0, Math.floor((zr.left - r.left) * dpr)), x1 = Math.min(cv.width, Math.ceil((zr.right - r.left) * dpr));
        const y0 = Math.max(0, Math.floor((zr.top - r.top) * dpr)), y1 = Math.min(cv.height, Math.ceil((zr.bottom - r.top) * dpr));
        for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
          const i = (y * cv.width + x) * 4; tot++;
          if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++;
        }
        res[z] = { changedPct: tot ? Math.round((1000 * n) / tot) / 10 : 0 };
      }
      return res;
    },
  };
  window.__qa = qa;
  return true;
})()`;
const qa = async (expr) => page.eval(`window.__qa.${expr}`);
const install = () => page.eval(HELPERS);

async function freshLoad(holdDecor = false) {
  let held = [];
  let off = null;
  if (holdDecor) {
    off = page.on('Fetch.requestPaused', (p) => held.push(p));
    await page.send('Fetch.enable', { patterns: DECOR_PATTERNS.map((urlPattern) => ({ urlPattern, requestStage: 'Request' })) });
  }
  await page.goto(server.base);
  await page.eval('localStorage.clear()');
  await page.reload();
  await install();
  return {
    async release() {
      for (const p of held.splice(0)) await page.send('Fetch.continueRequest', { requestId: p.requestId }).catch(() => {});
      off?.();
      await page.send('Fetch.disable');
    },
    count: () => held.length,
  };
}
const decorReady = async () => {
  await until("G.startup().decor === 'ready'", 'decor ready', 90000);
  await frames();
  await sleep(300);
};
const click = async (x, y) => {
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
    await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, pointerType: 'mouse' });
};
const hudButton = (re) => page.eval(`(() => { const b = [...document.querySelectorAll('.hud button')].find((b) => ${re}.test(b.textContent)); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, b.disabled]; })()`);
const shot = (f) => page.screenshot(out(f));

try {
  // ---------- 1. before / after deferred decor (desktop, same state: fresh save, first car parked) ----------
  if (STAGES.has('decor')) {
    const hold = await freshLoad(true);
    await sleep(800);
    const heldCount = hold.count();
    const st0 = await g('startup()');
    await frames();
    const view0 = await g('view()');
    await shot('01-desktop-fresh-predecor.png');
    const inv0 = await qa('inventory()');
    await g(`perform({ kind: 'receive' })`);
    await until("s.car?.stage === 'parked'", 'car parked');
    await idle('car idle');
    await sleep(3200); // toast fades
    await frames();
    const viewP = await g('view()');
    await shot('02-desktop-parked-predecor.png');
    const zonesPre = {};
    for (const z of ['intake', 'pallet', 'press', 'skip', 'terminal', 'garage']) zonesPre[z] = await g(`zoneRect('${z}')`);
    // release decor, sample the camera every ~40 ms while it arrives
    const samples = [];
    const t0 = Date.now();
    await hold.release();
    while (Date.now() - t0 < 15000) {
      const s = await page.eval('(() => { const v = window.__game.view(); return { t: Date.now(), d: window.__game.startup().decor, zoom: v.zoom, target: v.target, moving: v.moving, focus: v.focus }; })()');
      samples.push(s);
      if (s.d === 'ready' && samples.filter((x) => x.d === 'ready').length > 25) break;
      await sleep(40);
    }
    await decorReady();
    await sleep(500);
    const viewA = await g('view()');
    await shot('03-desktop-parked-postdecor.png');
    const zonesPost = {};
    for (const z of ['intake', 'pallet', 'press', 'skip', 'terminal', 'garage']) zonesPost[z] = await g(`zoneRect('${z}')`);
    let maxJump = 0, maxZoom = 0;
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1], b = samples[i];
      maxJump = Math.max(maxJump, Math.hypot(...a.target.map((v, k) => v - b.target[k])));
      maxZoom = Math.max(maxZoom, Math.abs(a.zoom - b.zoom));
    }
    const inv1 = await qa('inventory()');
    const overlap = await qa('decorOverlap()');
    // a real tap on a wheel after decor arrived
    const tgt = (await g('wheelTargets()'))[0];
    await click(tgt.x, tgt.y);
    await until('s.car.wheelsRemoved.length === 1', 'wheel tap after decor');
    report.decor = {
      startupBefore: st0, heldRequests: heldCount, view0, viewParkedPre: viewP, viewPost: viewA,
      cameraDuringDecor: { samples: samples.length, maxTargetStep: maxJump, maxZoomStep: maxZoom, moving: samples.some((s) => s.moving) },
      zonesPre, zonesPost, rootsPre: inv0.length, rootsPost: inv1.length, decorRootsPost: inv1.filter((o) => o.decor).length,
      overlapPctInZoneRects: overlap, wheelTapAfterDecor: true,
    };
    fs.writeFileSync(out('inventory.json'), JSON.stringify(inv1, null, 1) + '\n');
    console.log(JSON.stringify(report.decor, null, 1));
  }

  // ---------- 2. group contact sheets (diagnostic camera; full yard, car parked) ----------
  if (STAGES.has('groups')) {
    if (!STAGES.has('decor')) {
      await freshLoad(false);
      await g(`perform({ kind: 'receive' })`);
      await until("s.car?.stage === 'parked'", 'car parked');
    }
    await decorReady();
    await idle('idle');
    const inv = await qa('inventory()');
    const views = JSON.parse(fs.readFileSync('scripts/scene-qa.views.json', 'utf8'));
    const only = process.env.GROUPS?.split(',');
    for (const [name, def] of Object.entries(views)) {
      if (only && !only.includes(name)) continue;
      let list = def.views ?? [];
      if (def.each) {
        // one low-angle close-up per instance whose src matches
        const re = new RegExp(def.each);
        list = inv.filter((o) => re.test(o.src) && o.min).map((o) => {
          const c = [(o.min[0] + o.max[0]) / 2, (o.min[1] + o.max[1]) / 2, (o.min[2] + o.max[2]) / 2];
          const half = Math.max(0.6, Math.max(o.max[0] - o.min[0], o.max[1] - o.min[1], o.max[2] - o.min[2]) * (def.pad ?? 0.9));
          const esc = o.src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return { label: `${o.src} (${o.name})`, t: c, dir: def.dir ?? [1, 0.25, 0.6], half, only: def.isolate === false ? undefined : (def.with ? `${esc}|${def.with}` : `^${esc}\\|`) };
        });
      }
      await saveB64(out(`group-${name}.png`), await qa(`sheet(${JSON.stringify(list)}, ${def.cols ?? 3}, ${def.tw ?? 420})`));
      console.log('sheet', name, list.length);
    }
  }

  // ---------- 3. full loop with real taps (desktop, decor loaded) ----------
  const camTrack = async (ms) => {
    const s = [];
    const end = Date.now() + ms;
    while (Date.now() < end) {
      s.push(await page.eval('(() => { const v = window.__game.view(); return { zoom: v.zoom, target: v.target }; })()'));
      await sleep(30);
    }
    let step = 0;
    for (let i = 1; i < s.length; i++) step = Math.max(step, Math.hypot(...s[i].target.map((v, k) => v - s[i - 1].target[k])));
    return Math.round(step * 1000) / 1000;
  };
  if (STAGES.has('loop')) {
    await freshLoad(false);
    await decorReady();
    const L = {};
    const btn = async (re) => {
      const b = await hudButton(re);
      if (!b || b[2]) throw new Error(`HUD button ${re} missing/disabled`);
      await click(b[0], b[1]);
    };
    await shot('L00-idle.png');
    await btn('/Принять|машин/i');
    await sleep(800);
    await shot('L01-arriving.png');
    await until("s.car?.stage === 'parked'", 'parked');
    await idle('arrived');
    await sleep(300);
    await shot('L02-parked.png');
    for (let n = 0; n < 4; n++) {
      const t = (await g('wheelTargets()'))[0];
      await click(t.x, t.y);
      if (n === 0) {
        await sleep(200);
        await shot('L03-wheel-flight.png');
      }
      await until(`s.car.wheelsRemoved.length === ${n + 1}`, `wheel ${n + 1}`);
      await idle('wheel landed');
    }
    await sleep(500);
    await shot('L04-wheels-off.png');
    const car = await g("screenOf('car')");
    await click(car[0], car[1]);
    await sleep(450);
    await shot('L05-to-press.png');
    L.camToPress = await camTrack(1500);
    await until("s.car?.stage === 'in_press'", 'in press');
    await idle('in press');
    await shot('L06-in-press.png');
    const pr = await g("screenOf('press')");
    await click(pr[0], pr[1]);
    await sleep(800);
    await shot('L07-crushing.png');
    await sleep(700);
    await shot('L08-bale-slide.png');
    await until('!s.car', 'crushed');
    await idle('bale landed');
    await sleep(400);
    await shot('L09-bale-in-skip.png');
    const term = await g("screenOf('terminal')");
    await click(term[0], term[1]);
    await until('s.inventory.wheels === 0 && s.inventory.bales === 0', 'sold');
    await sleep(300);
    await shot('L10-sold.png');
    // second cycle through intents (same code path as taps), then buy the upgrade with the HUD button
    await g(`perform({ kind: 'receive' })`);
    await until("s.car?.stage === 'parked'", 'parked 2');
    for (const w of ['wheel-front-left', 'wheel-front-right', 'wheel-back-left', 'wheel-back-right']) await g(`perform({ kind: 'wheel', wheel: '${w}' })`);
    await idle('wheels 2');
    await g(`perform({ kind: 'car' })`);
    await until("s.car?.stage === 'in_press'", 'in press 2');
    await idle('press 2');
    await g(`perform({ kind: 'press' })`);
    await until('!s.car', 'crushed 2');
    await idle('bale 2');
    await g(`perform({ kind: 'sell' })`);
    await btn('/Пневмо/');
    await until('s.upgrades.autoWheels === true', 'upgrade');
    await btn('/Принять|машин/i');
    await until("s.car?.stage === 'parked'", 'parked 3');
    await sleep(250);
    await shot('L11-auto-wheels-flight.png');
    await idle('auto wheels');
    await sleep(600);
    await shot('L12-auto-wheels-done.png');
    L.state = await g('state()');
    L.overlapAtEnd = await qa('decorOverlap()');
    report.loop = L;
    console.log('loop', JSON.stringify({ camToPress: L.camToPress, money: L.state.money, inv: L.state.inventory, up: L.state.upgrades, overlap: L.overlapAtEnd }));
  }

  // ---------- 4. extreme pile fills through a test save (own profile) ----------
  if (STAGES.has('fill')) {
    for (const [wheels, bales, name] of [[6, 4, 'F1-mid'], [12, 12, 'F2-full'], [20, 20, 'F3-over-cap']]) {
      await freshLoad(false);
      await page.eval('window.__game.saveNow()');
      const key = await g('saveKey');
      const base = server.base.replace(/\/$/, '');
      await page.send('Page.navigate', { url: `${base}/src/game/config.ts` }); // same origin, no game (no save on unload)
      await sleep(800);
      await page.eval(`(() => {
        const ck = (t) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };
        for (const k of Object.keys(localStorage).filter((k) => k.startsWith(${JSON.stringify(key)}))) {
          const env = JSON.parse(localStorage.getItem(k));
          if (!env?.state?.inventory) continue;
          env.state.inventory = { wheels: ${wheels}, bales: ${bales} };
          env.checksum = ck(JSON.stringify(env.state));
          localStorage.setItem(k, JSON.stringify(env));
        }
      })()`);
      await page.goto(server.base);
      await install();
      await decorReady();
      const s = await g('state()');
      if (s.inventory.wheels !== wheels) throw new Error('test save not loaded');
      await shot(`${name}.png`);
      await saveB64(out(`${name}-closeup.png`), await qa(`sheet(${JSON.stringify([
        { label: `pallet wheels=${wheels} (iso)`, t: [-5.5, 1.2, 3.7], dir: [1, 1, 1], half: 2.2 },
        { label: 'pallet (low +Z)', t: [-5.5, 1.2, 3.7], dir: [0.3, 0.1, 1], half: 2.2 },
        { label: `skip bales=${bales} (iso)`, t: [3.5, 1, 4.4], dir: [1, 1, 1], half: 2.4 },
        { label: 'skip (low +Z)', t: [3.5, 1, 4.4], dir: [0.2, 0.1, 1], half: 2.4 },
      ])}, 2, 560)`));
    }
  }

  // ---------- 5. viewports + rotation, before / after decor ----------
  if (STAGES.has('views')) {
    const V = {};
    for (const [w, h, name] of [[1280, 800, 'desktop'], [390, 844, 'portrait'], [844, 390, 'landscape']]) {
      await page.resize(w, h);
      const hold = await freshLoad(true);
      await sleep(600);
      await g(`perform({ kind: 'receive' })`);
      await until("s.car?.stage === 'parked'", 'parked');
      await idle('idle');
      await sleep(3200);
      await frames();
      const pre = { view: await g('view()'), targets: await g('wheelTargets()') };
      await shot(`V-${name}-predecor.png`);
      await hold.release();
      const step = await camTrack(2500);
      await decorReady();
      await sleep(400);
      const post = { view: await g('view()'), targets: await g('wheelTargets()') };
      await shot(`V-${name}-postdecor.png`);
      V[name] = { decorCamStep: step, samePre: JSON.stringify(pre.view) === JSON.stringify(post.view), sameTargets: JSON.stringify(pre.targets) === JSON.stringify(post.targets), targets: post.targets.map((t) => [Math.round(t.x), Math.round(t.y), Math.round(t.r)]), overlap: await qa('decorOverlap()') };
      if (name === 'portrait') {
        // stage focus states in portrait: all wheels off → in press → sale
        for (const wh of ['wheel-front-left', 'wheel-front-right', 'wheel-back-left', 'wheel-back-right']) await g(`perform({ kind: 'wheel', wheel: '${wh}' })`);
        await idle('wheels');
        await sleep(1500);
        await shot('V-portrait-toPress.png');
        await g(`perform({ kind: 'car' })`);
        await until("s.car?.stage === 'in_press'", 'in press');
        await idle('press');
        await sleep(1500);
        await shot('V-portrait-press.png');
        await g(`perform({ kind: 'press' })`);
        await until('!s.car', 'crushed');
        await idle('bale');
        await sleep(1800);
        await shot('V-portrait-sale.png');
        // rotation mid-game: portrait → landscape → portrait (snap, no ease jump)
        await g(`perform({ kind: 'receive' })`);
        await until("s.car?.stage === 'parked'", 'parked R');
        await idle('R');
        const r0 = await g('view()');
        await page.resize(844, 390);
        await sleep(700);
        await frames();
        const r1 = await g('view()');
        await shot('V-rotate-landscape.png');
        const tL = await g('wheelTargets()');
        await page.resize(390, 844);
        await sleep(700);
        await frames();
        const r2 = await g('view()');
        await shot('V-rotate-portrait.png');
        const tP = await g('wheelTargets()');
        V.rotation = { back: JSON.stringify(r0.target) === JSON.stringify(r2.target) && r0.zoom === r2.zoom, moving: [r1.moving, r2.moving], landscapeTargets: tL.length, inView: tL.every((t) => t.x > 0 && t.x < 844 && t.y > 0 && t.y < 390) && tP.every((t) => t.x > 0 && t.x < 390 && t.y > 0 && t.y < 844) };
      }
    }
    await page.resize(W, H);
    report.views = V;
    console.log('views', JSON.stringify(V));
  }

  console.log('console problems:', page.problems.filter((p) => !IGNORED_CONSOLE.test(p)));
  fs.writeFileSync(out(`report-${[...STAGES].join('+')}.json`), JSON.stringify(report, null, 1) + '\n');
} finally {
  await page.close();
  server.stop();
}
