import { analytics, dispatch, gameStore, metaStore, playtestExport, saves, SAVE_KEY, session } from './state/store';
import { perform } from './intents';
import type { World, Zone } from './scene/World';
import { SCENE_LOOK } from './scene/look';
import type { CarCondition } from './scene/carCondition';
import { cameraView } from './scene/GameCanvas';
import { hudAvail, TOUCH_RADIUS } from './scene/camera';
import { startup } from './startup';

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
    carCondition: (force?: CarCondition) => world.carCondition(force),
    look: () => ({ preset: SCENE_LOOK.preset, decor: world.decorCount }),
    render: () => world.renderStats(),
    decorProbe: () => world.decorProbe(),
    /** Task 014: startup marks (ms) + deferred decor status. */
    startup: () => ({ ...startup, marks: performance.getEntriesByType('mark').filter((m) => m.name.startsWith('se:')).map((m) => m.name.slice(3)) }),
    /** Task 013: camera readout, free area between HUD panels, wheel tap targets (CSS px). */
    view: () => ({ ...cameraView, avail: hudAvail(canvas()) }),
    wheelTargets: () => world.wheelTargets(canvas(), TOUCH_RADIUS),
    zoneRect: (z: Zone) => world.zoneRect(z, canvas()),
    events: () => analytics.current(),
    session: () => {
      session.tick();
      return { activeMs: session.activeMs, totalMs: session.totalMs, interactions: session.interactions };
    },
    run: () => analytics.run,
    playtest: () => playtestExport(),
    saveNow: () => saves.save(gameStore.getState(), 'test'),
    /** Task 015: scene QA (scripts/scene-qa.mjs) — inventory + diagnostic renders with a separate camera. */
    world,
  };
}
