import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import { AnalyticsManager } from '../../services/analytics/AnalyticsManager';
import { SessionTracker } from '../../services/analytics/SessionTracker';
import { exportRun } from '../../services/analytics/playtestReport';
import { LocalStorageAdapter, MemoryAdapter } from '../../services/save/adapters';
import { SaveManager } from '../../services/save/SaveManager';
import { apply, recoverInterrupted, type Action } from './logic';
import { initialState, type GameState } from './types';
import { validateState } from './validate';

export const SAVE_KEY = 'scrap-empire.save.v1';

const storageOk = LocalStorageAdapter.available();
export const analytics = new AnalyticsManager(storageOk);

export const saves = new SaveManager<GameState>({
  storage: storageOk ? new LocalStorageAdapter() : new MemoryAdapter(),
  key: SAVE_KEY,
  validate: validateState,
  createDefault: initialState,
  onEvent: (name, props) => name !== 'save_completed' && analytics.track(name, props),
});

/** Non-persisted UI/session info (render and HUD only). */
export interface Meta {
  storage: 'localStorage' | 'memory';
  loadedFrom: 'main' | 'backup' | 'new';
  rolledBack: boolean;
  /** Last player-facing message (feedback for an action). */
  toast: { text: string; n: number } | null;
  /** Rejection of the last dispatched action (debug/tests). */
  lastReject: string | null;
}

const loaded = saves.load();
const recovered = recoverInterrupted(loaded.state);

export const gameStore = createStore<GameState>(() => recovered.state);
export const metaStore = createStore<Meta>(() => ({
  storage: storageOk ? 'localStorage' : 'memory',
  loadedFrom: loaded.source,
  rolledBack: recovered.rolledBack,
  toast: null,
  lastReject: null,
}));

if (!storageOk) analytics.track('storage_unavailable', {});
if (loaded.issues.length) analytics.track('game_error', { where: 'save_load', issues: loaded.issues });
// Persist the recovered state right away (never overwrites a valid save with defaults: a new game
// is written only when nothing valid existed).
saves.save(gameStore.getState(), 'load');

export const session = new SessionTracker(analytics, () => {
  const stage = gameStore.getState().car?.stage;
  return stage === 'arriving' || stage === 'crushing';
});

let toastN = 0;
export function toast(text: string) {
  metaStore.setState({ toast: { text, n: ++toastN } });
}

/** The only way to change game state. Saves synchronously after every accepted action. */
export function dispatch(action: Action): boolean {
  const before = gameStore.getState();
  const r = apply(before, action);
  if (!r.ok) {
    metaStore.setState({ lastReject: `${action.type}: ${r.reason}` });
    return false;
  }
  gameStore.setState(r.state, true);
  metaStore.setState({ lastReject: null });
  saves.save(r.state, action.type);
  report(action, before, r.state);
  return true;
}

function report(a: Action, before: GameState, after: GameState) {
  const t = (n: Parameters<AnalyticsManager['track']>[0], p: Record<string, unknown> = {}) => analytics.track(n, p);
  switch (a.type) {
    case 'receiveCar':
      return t('vehicle_received', { car: after.car?.id, n: after.stats.carsReceived });
    case 'removeWheel':
    case 'carArrived': {
      const n = after.stats.wheelsRemoved - before.stats.wheelsRemoved;
      if (n > 0) t('vehicle_part_removed', { car: a.carId, part: 'wheel', count: n, auto: a.type === 'carArrived' });
      return;
    }
    case 'completeCrush':
      return t('vehicle_crushed', { car: a.carId, n: after.stats.carsCrushed });
    case 'sell': {
      const amount = after.money - before.money;
      t('sale_completed', { tx: a.txId, amount, wheels: before.inventory.wheels, bales: before.inventory.bales });
      if (after.stats.sales === 1) t('first_sale_completed', { amount });
      return;
    }
    case 'buyUpgrade':
      return t('upgrade_purchased', { upgrade: a.upgrade, money_left: after.money });
  }
}

/** Anonymised export of the current playtest run (fresh heartbeat first, so active time is current). */
export function playtestExport() {
  session.flush('export');
  return exportRun(analytics.run, analytics.stored());
}

/**
 * Test mode only: erases this game's save + backup, starts a new analytics run id, and returns;
 * the caller reloads the page. No further save is written by this page, so the old progress can't return.
 */
export function resetProgress(): boolean {
  const s = gameStore.getState();
  analytics.track('progress_reset', { money: s.money, cars: s.stats.carsCrushed });
  session.flush('reset');
  session.stop();
  const ok = saves.reset();
  analytics.rotateRun();
  return ok;
}

/** Saves on tab hide (mobile may kill a hidden page; unload events are not relied on). */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saves.save(gameStore.getState(), 'hidden');
});

export const useGame = <T,>(sel: (s: GameState) => T) => useStore(gameStore, sel);
export const useMeta = <T,>(sel: (s: Meta) => T) => useStore(metaStore, sel);
