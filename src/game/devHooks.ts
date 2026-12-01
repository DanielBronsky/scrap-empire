import { analytics, dispatch, gameStore, metaStore, playtestExport, saves, SAVE_KEY, session } from './state/store';
import { perform } from './intents';
import type { World } from './scene/World';
import { SCENE_LOOK } from './scene/look';

/**
 * Dev-only hooks for scripts/verify-game.mjs (headless Chrome). Installed only when import.meta.env.DEV,
 * so production builds contain none of this.
 */
export function installDevHooks(world: World) {
  const canvas = () => document.querySelector('canvas')!;
  (window as unknown as Record<string, unknown>).__game = {
    ready: true,
    saveKey: SAVE_KEY,
    state: () => gameStore.getState(),
    meta: () => metaStore.getState(),
    dispatch,
    perform,
    busy: () => world.busy,
    screenOf: (name: string) => world.screenOf(name, canvas()),
    pressFit: () => world.pressFit(),
    look: () => ({ preset: SCENE_LOOK.preset, decor: world.decorCount }),
    events: () => analytics.current(),
    session: () => {
      session.tick();
      return { activeMs: session.activeMs, totalMs: session.totalMs, interactions: session.interactions };
    },
    run: () => analytics.run,
    playtest: () => playtestExport(),
    saveNow: () => saves.save(gameStore.getState(), 'test'),
  };
}
