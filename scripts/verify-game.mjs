#!/usr/bin/env node
// Reproducible checks for the Phase 2.0 gameplay prototype (headless Chrome over CDP, no test framework).
//   npm run verify:game            typecheck + browser checks + production build
//   npm run verify:game -- --quick browser checks only
//   npm run verify:game -- --shots also save the review screenshot (artifacts/visual-review/phase-2.0/)
//   Visual preset: default `desert` (Task 006); `?look=classic` shows the Phase 2.0 look.
// Headless Chrome renders with SwiftShader: this proves behaviour, NOT real GPU / mobile performance.
// Vite 8 refuses a second dev server of the same project while `npm run game` runs: stop it, or set BASE_URL to it.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { IGNORED_CONSOLE, openBrowser, sleep, startLabServer, waitFor } from './verify/cdp.mjs';

const args = new Set(process.argv.slice(2));
const QUICK = args.has('--quick');
const SHOTS = args.has('--shots');
const SHOT_DIR = 'artifacts/visual-review/phase-2.0';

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

  // ---------- resize / mobile portrait ----------
  await page.resize(390, 844);
  await sleep(800);
  const pts = await Promise.all(['press', 'terminal'].map((n) => point(n)));
  const btnsOk = await page.eval(`[...document.querySelectorAll('.btn')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 44; })`);
  check('portrait 390×844: yard re-framed, buttons on screen and ≥44 px', pts.every((p) => inViewport(p, 390, 844)) && btnsOk, { pts, btnsOk });
  await page.resize(W, H);
  await sleep(500);
  check('back to landscape: yard re-framed', inViewport(await point('terminal'), W, H));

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
console.log(`\n${results.length - failed.length}/${results.length} checks passed${SHOTS ? `; screenshot in ${SHOT_DIR}/` : ''}`);
process.exitCode = failed.length ? 1 : 0;
