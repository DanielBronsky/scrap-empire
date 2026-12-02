import { analytics } from './state/store';

/**
 * Task 014: local startup marks — `performance.mark('se:<step>')` + one analytics event per step, once per page.
 * Times are `performance.now()` ms (navigation start = 0). No platform SDK, no `game_ready` (docs/LOADING_AND_PLATFORM_SDK.md).
 *   boot → critical (initial_assets_loaded) → first-frame → controls (scene_ready) → first-action (first_gameplay_action)
 *   decor (decor_loaded) runs after `controls`, in the background.
 */
export const startup = {
  bootMs: 0,
  criticalMs: null as number | null,
  firstFrameMs: null as number | null,
  controlsMs: null as number | null,
  firstActionMs: null as number | null,
  decor: 'none' as 'none' | 'pending' | 'ready',
  decorFailed: [] as string[],
};

const now = () => Math.round(performance.now());
function mark(step: string, startTime?: number) {
  try {
    performance.mark(`se:${step}`, startTime === undefined ? undefined : { startTime });
  } catch {
    /* marks are diagnostics only */
  }
}

export function bootStarted() {
  startup.bootMs = now();
  mark('boot');
  return startup.bootMs;
}

/** Critical models + textures loaded. */
export function criticalReady(models: number) {
  startup.criticalMs = now();
  mark('critical');
  analytics.track('initial_assets_loaded', { ms: startup.criticalMs, models });
}

/** First frame rendered with the camera framed, World mounted and the canvas picker bound (HUD is mounted with it). */
export function sceneReady(firstFrameMs: number) {
  if (startup.controlsMs !== null) return false;
  startup.firstFrameMs = Math.round(firstFrameMs);
  startup.controlsMs = now();
  mark('first-frame', startup.firstFrameMs);
  mark('controls');
  analytics.track('scene_ready', { ms: startup.controlsMs, first_frame_ms: startup.firstFrameMs });
  return true;
}

/** First player command the game accepted on this page (never a tap on the loader: needs scene_ready). */
export function gameplayAction(kind: string) {
  if (startup.controlsMs === null || startup.firstActionMs !== null) return;
  startup.firstActionMs = now();
  mark('first-action');
  analytics.track('first_gameplay_action', { ms: startup.firstActionMs, since_ready_ms: startup.firstActionMs - startup.controlsMs, action: kind });
}

export function decorStarted() {
  startup.decor = 'pending';
}

export function decorDone(models: number, failed: string[]) {
  startup.decor = 'ready';
  startup.decorFailed = failed;
  mark('decor');
  analytics.track('decor_loaded', { ms: now(), models, failed: failed.length });
}

// ---------- the static loader in game.html (#boot), visible before any JS ----------

/**
 * Removes the loader once the World exists, right before the canvas mounts — before the WebGL context exists:
 * a full-screen layer over the canvas measurably delayed the first frame's shader compilation in headless Chrome
 * (task 014); the old React loader also disappeared at this point.
 */
export function bootDone() {
  document.getElementById('boot')?.remove();
}

/** Switches the static loader to its error state; its button reloads the page (no automatic retries). */
export function bootFailed(detail: string) {
  const el = document.getElementById('boot');
  if (!el) return;
  el.classList.add('failed');
  const msg = el.querySelector('.msg');
  if (msg) msg.textContent = 'Не удалось загрузить двор';
  const d = el.querySelector('.detail');
  if (d) d.textContent = detail.slice(0, 160);
}
