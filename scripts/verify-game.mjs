#!/usr/bin/env node
// Reproducible checks for the Phase 2.0 gameplay prototype (headless Chrome over CDP, no test framework).
//   npm run verify:game            typecheck + browser checks + production build
//   npm run verify:game -- --quick browser checks only
//   npm run verify:game -- --shots also save the review screenshot (artifacts/visual-review/phase-2.0/)
//   npm run verify:game -- --shots-013 also save the task 013 control shots desktop/portrait/landscape + targets.json
//   npm run verify:game -- --compare also save the car-condition comparison (Task 007, same light and camera)
//   Visual preset: default `desert` (Task 006); `?look=classic` shows the Phase 2.0 look.
// Headless Chrome renders with SwiftShader: this proves behaviour, NOT real GPU / mobile performance.
// Vite 8 refuses a second dev server of the same project while `npm run game` runs: stop it, or set BASE_URL to it.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { IGNORED_CONSOLE, openBrowser, sleep, startLabServer, waitFor } from './verify/cdp.mjs';
import { readPng, writePng } from './lib/png.mjs';

const args = new Set(process.argv.slice(2));
const QUICK = args.has('--quick');
const SHOTS = args.has('--shots');
const SHOTS_013 = args.has('--shots-013');
const COMPARE = args.has('--compare');
const SHOT_DIR = 'artifacts/visual-review/phase-2.0';
const SHOT_DIR_013 = 'artifacts/visual-review/task-013';
const COMPARE_FILE = path.join(SHOT_DIR, 'vehicle-condition-faded-dirty-rusty.png');
/** Same FNV-1a pick as src/game/scene/carCondition.ts (Task 007): car id → visual condition. */
const CONDITIONS = ['faded', 'dirty', 'rusty'];
const conditionOf = (id) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  return CONDITIONS[(h >>> 0) % CONDITIONS.length];
};

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`);
};
const run = (cmd) => {
  try {
    return [true, execSync(cmd, { stdio: 'pipe' }).toString()];
  } catch (e) {
    return [false, String(e.stdout ?? '') + String(e.stderr ?? '')];
  }
};

if (!QUICK) {
  const [ok, out] = run('npx tsc -b');
  check('typecheck (tsc -b)', ok, out.slice(0, 400));
}

const W = 1280, H = 800;
const server = await startLabServer(5198, 'vite.game.config.ts');
const page = await openBrowser({ width: W, height: H, port: 9334, ready: '!!window.__game?.ready' });
const g = (expr) => page.eval(`window.__game.${expr}`);
const state = () => g('state()');
const until = (expr, what, ms = 45000) => waitFor(() => page.eval(`(() => { const G = window.__game; const s = G?.state?.(); return ${expr}; })()`), ms, what);
const idle = (what) => until('G.busy() === false', what);

async function mouseAt([x, y]) {
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
    await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
}
async function touchAt([x, y]) {
  await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const point = async (name) => {
  const p = await g(`screenOf(${JSON.stringify(name)})`);
  if (!p) throw new Error(`no screen point for ${name}`);
  return p;
};
const clickButton = (label) =>
  page.eval(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.startsWith(${JSON.stringify(label)}));
    if (!b || b.disabled) return false; b.click(); return true; })()`);
/** Real mouse click on a HUD button (first_interaction comes from pointerdown, like a real player). */
async function mouseButton(label) {
  const p = await page.eval(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.startsWith(${JSON.stringify(label)}));
    if (!b || b.disabled) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  if (!p) return false;
  await mouseAt(p);
  return true;
}
/** Zoomed crops around the car, one per forced condition (dev preview), returned as decoded PNGs. */
async function conditionTiles() {
  const [x, y] = await point('car');
  const clip = { x: x - 190, y: y - 120, width: 380, height: 230, scale: 1.5 };
  const tiles = [];
  for (const c of CONDITIONS) {
    await g(`carCondition(${JSON.stringify(c)})`);
    await sleep(700);
    const r = await page.send('Page.captureScreenshot', { format: 'png', clip });
    const file = path.join(SHOT_DIR, `.tile-${c}.png`);
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    tiles.push(readPng(file));
    fs.rmSync(file);
  }
  return tiles;
}
function stitch(rows, file) {
  const tw = rows[0][0].width, th = rows[0][0].height, gap = 6;
  const width = tw * rows[0].length + gap * (rows[0].length - 1), height = th * rows.length + gap * (rows.length - 1);
  const data = Buffer.alloc(width * height * 4, 255);
  rows.forEach((row, ri) => row.forEach((t, ci) => {
    for (let yy = 0; yy < th; yy++)
      t.data.copy(data, ((ri * (th + gap) + yy) * width + ci * (tw + gap)) * 4, yy * tw * 4, (yy + 1) * tw * 4);
  }));
  writePng(file, { width, height, data });
}
const toastText = () => page.eval(`window.__game.meta().toast?.text ?? ''`);
const inViewport = ([x, y], w, h) => x > 0 && y > 0 && x < w && y < h;

const expectedProblems = [];
try {
  // ---------- fresh start ----------
  await page.goto(server.base);
  await page.eval('localStorage.clear()');
  await page.reload();
  let s = await state();
  check('fresh game: $0, empty yard', s.money === 0 && !s.car && s.carSeq === 0, { money: s.money, car: s.car });

  const fit = await g('pressFit()');
  check(
    'press fits the car body',
    fit.car.length < fit.interior.length && fit.car.width < fit.interior.width && fit.openClearance > 0.2,
    `car ${fit.car.length.toFixed(2)}×${fit.car.width.toFixed(2)} m, press ${fit.interior.length}×${fit.interior.width} m, clearance ${fit.openClearance.toFixed(2)} m`,
  );

  // ---------- cycle 1: real mouse + touch input ----------
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  check('fresh game: hint says what to do first', (await page.eval(`document.querySelector('.hint')?.textContent`)) === 'Прими первую машину');
  check('HUD "Принять машину" works (mouse)', await mouseButton('Принять машину'));
  await until("s.car?.stage === 'parked'", 'car 1 parked');
  check('car delivered to intake', true);
  const cond1 = await g('carCondition()');
  check('car condition follows its id (desert look)', cond1 === conditionOf('car-1'), cond1);
  const compareRows = [];
  if (COMPARE) {
    await idle('car 1 settled');
    compareRows.push(await conditionTiles());
    await g(`carCondition(${JSON.stringify(cond1)})`);
  }
  check('tap on car with wheels on explains why', (await g(`perform({ kind: 'car' })`)) === false && (await toastText()).startsWith('Сначала сними колёса'));

  await mouseAt(await point('wheel-front-left'));
  await until('s.car.wheelsRemoved.length === 1', 'wheel 1 by mouse', 8000).catch(() => {});
  s = await state();
  check('mouse tap removes a wheel', s.car.wheelsRemoved.includes('wheel-front-left'), s.car.wheelsRemoved);

  await touchAt(await point('wheel-back-left'));
  await until('s.car.wheelsRemoved.length === 2', 'wheel 2 by touch', 8000).catch(() => {});
  s = await state();
  check('touch tap removes a wheel', s.car.wheelsRemoved.includes('wheel-back-left'), s.car.wheelsRemoved);

  if (SHOTS) {
    await idle('wheel flights landed');
    await sleep(600);
    await page.screenshot(path.join(SHOT_DIR, 'prototype-yard-dismantling.png'));
  }
  const repeat = await g(`perform({ kind: 'wheel', wheel: 'wheel-front-left' })`);
  check('same wheel cannot be removed twice', repeat === false && (await state()).inventory.wheels === 2);

  for (const w of ['wheel-front-right', 'wheel-back-right']) {
    await mouseAt(await point(w));
    await sleep(150);
  }
  await until('s.car.wheelsRemoved.length === 4', 'all wheels off');
  await idle('wheel flights');
  if (COMPARE) {
    await sleep(500); // body lowered to the ground
    compareRows.push(await conditionTiles());
    await g(`carCondition(${JSON.stringify(cond1)})`);
    stitch(compareRows, COMPARE_FILE);
  }
  await mouseAt(await point('car'));
  await until("s.car?.stage === 'in_press'", 'car into press (tap on car)');
  await idle('body moved into press');
  await touchAt(await point('press'));
  await until("s.car?.stage === 'crushing'", 'press started by touch', 8000);
  check('tap car → press, touch press → crushing', true);
  await until('s.car === null && s.inventory.bales === 1', 'crush complete');
  s = await state();
  check('crush gives one metal bale and keeps 4 wheels', s.inventory.bales === 1 && s.inventory.wheels === 4, s.inventory);
  check('crush result shown to the player', (await toastText()).includes('блок металла'), await toastText());

  await idle('bale landed');
  await mouseAt(await point('terminal'));
  await until('s.money === 100', 'sale by tapping the terminal', 8000);
  s = await state();
  check('sale: 4×$15 + $40 = $100, inventory emptied', s.money === 100 && s.inventory.wheels === 0 && s.inventory.bales === 0, { money: s.money });
  check('sale feedback shown', (await toastText()) === 'Продано: +$100', await toastText());
  await mouseButton('Пневмогайковёрт');
  s = await state();
  check('unaffordable upgrade tap explains effect + missing $50, buys nothing', !s.upgrades.autoWheels && s.money === 100 && (await toastText()).includes('не хватает $50'), await toastText());

  // ---------- refresh after sale ----------
  await page.reload();
  s = await state();
  check('refresh after sale keeps money, no repeat payout', s.money === 100 && s.saleSeq === 1 && s.inventory.wheels === 0, { money: s.money });
  const replay = await g(`dispatch({ type: 'sell', txId: 'sale/1' })`);
  check('replayed sale transaction id is rejected', replay === false && (await state()).money === 100, await g('meta().lastReject'));

  // ---------- cycle 2: refresh during crushing ----------
  await g(`perform({ kind: 'receive' })`);
  await until("s.car?.stage === 'parked'", 'car 2 parked');
  const cond2 = await g('carCondition()');
  for (const w of ['wheel-front-left', 'wheel-front-right', 'wheel-back-left', 'wheel-back-right']) await g(`perform({ kind: 'wheel', wheel: '${w}' })`);
  await idle('car 2 wheels');
  await g(`perform({ kind: 'car' })`);
  await idle('car 2 into press');
  await g(`perform({ kind: 'press' })`);
  check('crushing started', (await state()).car?.stage === 'crushing');
  await page.reload(); // mid-crush
  s = await state();
  const meta = await g('meta()');
  check('refresh mid-crush rolls back to "in press" without reward', s.car?.stage === 'in_press' && s.inventory.bales === 0 && s.inventory.wheels === 4 && meta.rolledBack, {
    stage: s.car?.stage,
    inv: s.inventory,
  });
  check('car condition reproduced after refresh', cond2 === conditionOf('car-2') && (await g('carCondition()')) === cond2, { before: cond2, id: s.car?.id });
  await g(`perform({ kind: 'press' })`);
  await until('s.car === null && s.inventory.bales === 1', 'crush 2 complete');
  const dupCrush = await g(`dispatch({ type: 'completeCrush', carId: 'car-2' })`);
  check('second completion of the same crush is rejected', dupCrush === false && (await state()).inventory.bales === 1);
  await idle('bale 2 landed');
  const both = await page.eval(`[window.__game.perform({ kind: 'sell' }), window.__game.perform({ kind: 'sell' })]`);
  s = await state();
  check('double sell in one tick pays once', both[0] === true && both[1] === false && s.money === 200, { both, money: s.money });

  // ---------- upgrade ----------
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const upBtn = await page.eval(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.startsWith('Пневмогайковёрт'));
    const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await touchAt(upBtn);
  await until('s.upgrades.autoWheels', 'upgrade bought by touch', 5000).catch(() => {});
  check('upgrade button works by touch at $200', (await state()).upgrades.autoWheels);
  s = await state();
  check('upgrade bought: $200 − $150 = $50', s.upgrades.autoWheels && s.money === 50, { money: s.money });
  const dupUp = await g(`dispatch({ type: 'buyUpgrade', upgrade: 'autoWheels' })`);
  check('upgrade cannot be bought twice', dupUp === false && (await state()).money === 50);
  await page.reload();
  s = await state();
  check('upgrade persists after refresh', s.upgrades.autoWheels && s.money === 50);

  // ---------- cycle 3: automated wheel removal ----------
  await g(`perform({ kind: 'receive' })`);
  await until("s.car?.stage === 'parked' && s.car.wheelsRemoved.length === 4", 'auto wheels', 20000);
  check('upgrade removes all 4 wheels on arrival without input', (await state()).inventory.wheels === 4);
  check('upgrade effect shown to the player', (await toastText()).includes('сам снял колёса'), await toastText());
  await idle('auto wheel flights');

  // ---------- corrupted save → backup ----------
  const before = await state();
  await page.eval(`localStorage.setItem(window.__game.saveKey, '{"format":"scrap-empire-save","version":1,"checksum":"bad","state":{}}')`);
  await page.reload();
  s = await state();
  const m2 = await g('meta()');
  check('corrupted main save → restored from valid backup', m2.loadedFrom === 'backup' && s.upgrades.autoWheels && s.money === before.money, {
    loadedFrom: m2.loadedFrom,
    money: s.money,
  });
  const raw = JSON.parse(await page.eval(`localStorage.getItem(window.__game.saveKey)`));
  check('main save rewritten with valid data (not defaults)', raw.state?.upgrades?.autoWheels === true && raw.version === 1);

  // ---------- analytics + errors ----------
  await page.eval(`setTimeout(() => { throw new Error('verify: injected error'); })`);
  expectedProblems.push(/verify: injected error/);
  await sleep(300);
  // the backup is one save older (car 3 still arriving) — let it arrive, then keep playing
  await until("s.car?.stage === 'parked' && s.car.wheelsRemoved.length === 4", 'car 3 after restore', 20000);
  await idle('car 3 settled');
  await g(`perform({ kind: 'car' })`);
  check('gameplay continues after an uncaught error', (await state()).car?.stage === 'in_press');
  const stored = await page.eval(`JSON.parse(localStorage.getItem('scrap-empire.analytics.v1') || '[]').map((e) => e.name)`);
  const need = ['game_launched', 'session_started', 'loading_completed', 'first_interaction', 'vehicle_received', 'vehicle_part_removed', 'vehicle_crushed', 'sale_completed', 'first_sale_completed', 'upgrade_purchased', 'checkpoint_restored', 'game_error'];
  const missing = need.filter((n) => !stored.includes(n));
  check('local analytics events recorded', !missing.length, missing.length ? `missing ${missing}` : `${stored.length} events`);
  check('first_sale_completed recorded once', stored.filter((n) => n === 'first_sale_completed').length === 1);
  await mouseAt([60, H - 60]); // a real interaction in this page load (empty ground)
  await sleep(1000);
  const sess = await g('session()');
  check('active session time counted', sess.activeMs > 0 && sess.interactions > 0, sess);

  // ---------- playtest report (anonymised export of the current run) ----------
  const rep = await g('playtest()');
  const sm = rep.summary;
  const f = sm.first;
  check(
    'playtest summary: times to first action/sale/upgrade, cars, active time, errors',
    f.interaction !== null && f.interaction <= f.vehicle && f.vehicle < f.sale && f.sale < f.upgrade && sm.cars_processed === 2 && sm.sales === 2 && sm.active_ms > 0 && sm.errors >= 1,
    { first: f, cars: sm.cars_processed, active: sm.active_ms, errors: sm.errors },
  );
  check('key event sequence in order', sm.order_ok && sm.funnel.length === 9, sm.funnel.join('>'));
  const repText = JSON.stringify(rep);
  check('export is compact and anonymised (relative ms, no ids/UA/timestamps)', rep.events.every((e) => !('t' in e) && !('session' in e)) && !/Mozilla|HeadlessChrome|"t":17/.test(repText), `${rep.events.length} events, ${repText.length} B`);

  // ---------- test-mode reset ----------
  const oldRun = await g('run()');
  await page.eval(`localStorage.setItem('other-app.data', 'keep')`);
  await g('saveNow()');
  const hadBackup = await page.eval(`localStorage.getItem(window.__game.saveKey + '.backup') !== null`);
  const noPanel = await page.eval(`!document.querySelector('.test-toggle')`);
  await page.goto(server.base + '?test');
  check('test panel only with ?test (backup exists before reset)', noPanel && (await page.eval(`!!document.querySelector('.test-toggle')`)) && hadBackup);
  await clickButton('Тест');
  await sleep(100);
  await clickButton('Сбросить прогресс');
  await sleep(100);
  check('reset asks for confirmation first', (await state()).upgrades.autoWheels && (await page.eval(`!!document.querySelector('.test-confirm')`)));
  await clickButton('Да, сбросить').catch(() => {}); // the page reloads during this call
  await sleep(500);
  await waitFor(() => page.eval(`window.__game?.ready && window.__game.run() !== ${JSON.stringify(oldRun)}`), 60000, 'reload after reset');
  s = await state();
  const keys = await page.eval(`({ backup: localStorage.getItem(window.__game.saveKey + '.backup'), other: localStorage.getItem('other-app.data') })`);
  check('reset: fresh game, new run id, old backup gone, other data kept', s.money === 0 && !s.upgrades.autoWheels && s.carSeq === 0 && keys.backup === null && keys.other === 'keep', { money: s.money, keys });
  await page.eval(`localStorage.setItem(window.__game.saveKey, 'garbage')`);
  await page.reload();
  s = await state();
  check('after reset a corrupt save does not bring old progress back', s.money === 0 && !s.upgrades.autoWheels, { money: s.money, from: (await g('meta()')).loadedFrom });
  const runEv = (await g('playtest()')).events.map((e) => e.n);
  check('new run starts clean (no old-run events)', runEv[0] !== 'progress_reset' && !runEv.includes('upgrade_purchased'), runEv.slice(0, 6).join(','));

  // ---------- visual preset (Task 006): URL only, decor inert, save untouched ----------
  const lookNew = await g('look()');
  const savedState = () => page.eval(`JSON.parse(localStorage.getItem(window.__game.saveKey)).checksum`); // covers `state` only (not seq/savedAt)
  const saveBefore = await savedState();
  await page.goto(server.base + '?look=classic');
  const lookOld = await g('look()');
  const saveClassic = await savedState();
  await page.goto(server.base);
  check(
    'visual preset: desert by default with decor, ?look=classic = Phase 2.0 look, saved game state unchanged',
    lookNew.preset === 'desert' && lookNew.decor > 0 && lookOld.preset === 'classic' && lookOld.decor === 0 && saveBefore === saveClassic,
    { lookNew, lookOld },
  );

  // Tasks 008/012: a camera ray through the centre of every decor object must never stop on decor
  const probe = await g('decorProbe()');
  check('yard decor (garage, stored cars, scrap piles) never takes a tap', probe && probe.probed >= 30 && probe.hitDecor === 0, probe);

  // ---------- resize / mobile portrait ----------
  await page.resize(390, 844);
  await sleep(800);
  const pts = await Promise.all(['press', 'terminal'].map((n) => point(n)));
  const btnsOk = await page.eval(`[...document.querySelectorAll('.btn')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 44; })`);
  check('portrait 390×844: yard re-framed, buttons on screen and ≥44 px', pts.every((p) => inViewport(p, 390, 844)) && btnsOk, { pts, btnsOk });
  await page.resize(W, H);
  await sleep(500);
  check('back to landscape: yard re-framed', inViewport(await point('terminal'), W, H));

  // ---------- Task 013: framing between the HUD panels, full cycle by mouse and by touch, rotation mid-game ----------
  const VIEWS = [['desktop', 1280, 800], ['portrait', 390, 844], ['landscape', 844, 390]];
  const ZONES = { overview: ['intake', 'pallet', 'press', 'skip', 'terminal'], intake: ['intake', 'pallet'], toPress: ['intake', 'pallet', 'press'], press: ['press', 'skip'], sale: ['skip', 'terminal'] };
  const settled = () => waitFor(() => page.eval(`!window.__game.view().moving && window.__game.busy() === false`), 15000, 'camera settled').then(() => sleep(150));
  const tapWith = (input, p) => (input === 'touch' ? touchAt(p) : mouseAt(p));
  const buttonAt = (label) => page.eval(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.startsWith(${JSON.stringify(label)}));
    if (!b || b.disabled) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  /** A point the player taps: on screen, inside the free area, and the canvas (not a HUD element) is what's there. */
  const reachable = (p) => page.eval(`(() => { const [x, y] = ${JSON.stringify(p)}; const a = window.__game.view().avail;
    return x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h && document.elementFromPoint(x, y)?.tagName === 'CANVAS'; })()`);
  /** Every zone of the current focus lies inside the free area (1 px tolerance). */
  const zonesFree = () => page.eval(`(() => { const G = window.__game, v = G.view(), a = v.avail;
    return ${JSON.stringify(ZONES)}[v.focus].every((z) => { const r = G.zoneRect(z);
      return r.left >= a.x - 1 && r.right <= a.x + a.w + 1 && r.top >= a.y - 1 && r.bottom <= a.y + a.h + 1; }); })()`);
  const targetsMeasured = {};
  for (const [name, vw, vh] of VIEWS) {
    for (const input of ['mouse', 'touch']) {
      await page.resize(vw, vh);
      await page.eval('localStorage.clear()');
      await page.reload();
      const tag = `${name} ${vw}×${vh} (${input})`;
      const problems = [];
      const expect = (ok, what) => ok || problems.push(what);
      await settled();
      expect(await zonesFree(), 'idle: zones under HUD');
      await tapWith(input, await buttonAt('Принять машину'));
      await until("s.car?.stage === 'parked'", `${tag}: car parked`);
      await settled();
      expect(await zonesFree(), 'wheels: zones under HUD');
      const targets = await g('wheelTargets()');
      let minGap = Infinity;
      for (const t of targets) for (const u of targets) if (t !== u) minGap = Math.min(minGap, Math.hypot(t.x - u.x, t.y - u.y));
      targetsMeasured[name] = { focus: (await g('view()')).focus, pxPerM: +(await g('view()')).zoom.toFixed(1), targetDiameter: Math.round(2 * targets[0].r), minCentreGap: Math.round(minGap) };
      for (const t of targets) expect(await reachable([t.x, t.y]), `${t.wheel} not reachable`);
      if (SHOTS_013 && input === 'mouse') {
        fs.mkdirSync(SHOT_DIR_013, { recursive: true });
        await page.screenshot(path.join(SHOT_DIR_013, `${name}.png`));
      }
      // overlap: tap 40% of the way towards the nearest neighbour → only the nearer wheel comes off
      const [a] = targets;
      const nb = targets.filter((t) => t !== a).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
      await tapWith(input, [a.x + (nb.x - a.x) * 0.4, a.y + (nb.y - a.y) * 0.4]);
      await sleep(250);
      let st = await state();
      expect(st.car.wheelsRemoved.length === 1 && st.car.wheelsRemoved[0] === a.wheel && st.inventory.wheels === 1, `overlap tap removed ${st.car.wheelsRemoved}`);
      for (const t of targets.slice(1)) {
        const last = t === targets[targets.length - 1];
        const live = (await g('wheelTargets()')).find((x) => x.wheel === t.wheel);
        if (last && input === 'touch') {
          // hold the finger: the focus may change (portrait), but the camera waits for the release
          const z0 = (await g('view()')).zoom;
          await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: live.x, y: live.y, id: 1 }] });
          await sleep(700);
          const held = await g('view()');
          expect(held.zoom === z0, 'camera moved during a held touch');
          await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          if (name === 'portrait') {
            await settled();
            expect((await g('view()')).zoom !== z0, 'portrait focus did not follow the stage after release');
          }
        } else await tapWith(input, [live.x, live.y]);
        await sleep(120);
      }
      await until('s.car.wheelsRemoved.length === 4 && s.inventory.wheels === 4', `${tag}: 4 wheels, one per tap`);
      await settled();
      expect(await zonesFree(), 'to press: zones under HUD');
      const carP = await point('car');
      expect(await reachable(carP), 'car not reachable');
      await tapWith(input, carP);
      await until("s.car?.stage === 'in_press'", `${tag}: car into press`);
      await settled();
      expect(await zonesFree(), 'press: zones under HUD');
      const pressP = await point('press');
      expect(await reachable(pressP), 'press not reachable');
      await tapWith(input, pressP);
      await until('s.car === null && s.inventory.bales === 1', `${tag}: crushed`);
      await settled();
      expect(await zonesFree(), 'sale: zones under HUD');
      const termP = await point('terminal');
      expect(await reachable(termP), 'terminal not reachable');
      await tapWith(input, termP);
      await until('s.money === 100', `${tag}: sold`, 8000).catch(() => {});
      st = await state();
      expect(st.money === 100 && st.stats.wheelsRemoved === 4 && st.saleSeq === 1, `economy ${st.money}/${st.stats.wheelsRemoved}/${st.saleSeq}`);
      if (name === 'desktop') {
        const roof = await g(`zoneRect('garage')`);
        const a2 = (await g('view()')).avail;
        expect(roof.top >= a2.y - 1, `workshop roof under the top panel (${roof.top.toFixed(0)} < ${a2.y})`);
      }
      check(`task 013 ${tag}: full cycle, targets reachable, nothing under HUD`, !problems.length, problems.length ? problems.join('; ') : targetsMeasured[name]);
    }
  }
  if (SHOTS_013) fs.writeFileSync(path.join(SHOT_DIR_013, 'targets.json'), JSON.stringify(targetsMeasured, null, 2) + '\n');
  check('task 013: wheel targets ≥ 44 px wherever the wheels are ≥ 44 px apart', Object.values(targetsMeasured).every((t) => t.targetDiameter >= 44 && (t.minCentreGap >= 44 || t.focus === 'overview')), targetsMeasured);

  // rotation / resize mid-game: no reset, animation finishes, save intact, frame valid
  await page.resize(390, 844);
  await page.eval('localStorage.clear()');
  await page.reload();
  const run0 = await g('run()');
  await g(`perform({ kind: 'receive' })`);
  await page.resize(844, 390); // while the car is driving in
  await until("s.car?.stage === 'parked'", 'car parked after rotation');
  for (const w of ['wheel-front-left', 'wheel-front-right', 'wheel-back-left', 'wheel-back-right']) await g(`perform({ kind: 'wheel', wheel: '${w}' })`);
  await idle('wheels after rotation');
  await g(`perform({ kind: 'car' })`);
  await idle('car into press');
  await g(`perform({ kind: 'press' })`);
  await sleep(400);
  await page.resize(390, 844); // mid-crush
  await sleep(200);
  await page.resize(1280, 800);
  await until('s.car === null && s.inventory.bales === 1', 'crush finished across resizes');
  await settled();
  s = await state();
  const saved = await page.eval(`JSON.parse(localStorage.getItem(window.__game.saveKey)).state.inventory.bales`);
  check('task 013: rotation/resize mid-drive and mid-crush keep the run, animation and save', (await g('run()')) === run0 && s.inventory.wheels === 4 && saved === 1 && (await zonesFree()), {
    bales: s.inventory.bales,
    saved,
  });

  const ours = page.problems.filter((p) => !IGNORED_CONSOLE.test(p) && !expectedProblems.some((r) => r.test(p)));
  check('console clean (except the injected test error)', !ours.length, ours.slice(0, 5).join(' | '));
} catch (e) {
  check('browser run', false, e.message);
} finally {
  await page.close();
  server.stop();
}

if (!QUICK) {
  const [ok, out] = run('npm run game:build');
  check('production build (npm run game:build)', ok, ok ? (out.match(/copied \d+ files \([^)]+\)/) ?? [''])[0] : out.slice(-400));
  if (ok) {
    const js = fs.readdirSync('dist-game/assets').filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join('dist-game/assets', f), 'utf8')).join('');
    check('build excludes dev hooks and the asset manifest', !js.includes('__game') && !js.includes('preferredFormat'));
    const models = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.(glb|fbx|obj)$/i.test(e.name) && models.push(e.name)));
    walk('dist-game/asset-library');
    const expected = JSON.parse(fs.readFileSync('src/game/gameAssets.json', 'utf8')).length;
    check(`build ships only the selected models (${expected} in gameAssets.json)`, models.length === expected, models.join(', '));
    const tex = JSON.parse(fs.readFileSync('derived-assets/textures.json', 'utf8')).textures;
    const jpgs = [];
    const walkJpg = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walkJpg(path.join(d, e.name)) : /\.jpe?g$/i.test(e.name) && jpgs.push(e.name)));
    walkJpg('dist-game');
    check('build ships only the derived 512² textures (no 1K originals)', jpgs.length === tex.length && tex.every((t) => fs.existsSync(path.join('dist-game', t.file))), jpgs.join(', '));
  }
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed${SHOTS ? `; screenshot in ${SHOT_DIR}/` : ''}${COMPARE ? `; comparison ${COMPARE_FILE}` : ''}`);
process.exitCode = failed.length ? 1 : 0;
