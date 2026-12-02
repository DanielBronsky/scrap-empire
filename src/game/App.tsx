import { useCallback, useEffect, useRef, useState } from 'react';
import { criticalKeys, decorKeys, GameAssetLoader } from './scene/assets';
import { loadDesertTextures, loadSandNormal, type DesertTextures } from './scene/desert';
import { SCENE_LOOK } from './scene/look';
import { GameCanvas } from './scene/GameCanvas';
import { World } from './scene/World';
import { analytics, gameStore } from './state/store';
import { perform, sceneDispatch } from './intents';
import { Hud } from './ui/Hud';
import { installDevHooks } from './devHooks';
import { TestPanel, TEST_MODE } from './ui/TestPanel';
import { bootDone, bootFailed, criticalReady, decorDone, decorStarted, sceneReady } from './startup';

/** Task 014: decor models in flight at once (after the first frame; the critical scene is already playable). Plus the sand normal map. */
const DECOR_CONCURRENCY = 3;

/**
 * Startup (Task 014): critical models + ground/rust textures → World → first framed frame (= controls ready,
 * static loader removed) → decor models in the background. The loader in game.html covers everything before.
 */
export function App() {
  const [world, setWorld] = useState<World | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loaderRef = useRef<GameAssetLoader | null>(null);
  const texRef = useRef<DesertTextures | null>(null);
  const alive = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let w: World | null = null;
    let unsub = () => {};
    const loader = new GameAssetLoader();
    loaderRef.current = loader;
    alive.current = true;
    const desert = SCENE_LOOK.preset === 'desert';
    const t0 = performance.now();
    Promise.all([loader.load(criticalKeys(desert)), desert ? loadDesertTextures() : null])
      .then(([{ templates }, tex]) => {
        if (cancelled) {
          for (const t of tex ? [tex.sand, tex.sandNormal, tex.rust] : []) t.dispose();
          return loader.dispose(); // StrictMode double-mount / unmount during load
        }
        criticalReady(Object.keys(templates).length);
        texRef.current = tex;
        w = new World(templates, gameStore.getState(), sceneDispatch, tex);
        unsub = gameStore.subscribe((s) => w!.sync(s));
        bootDone();
        analytics.track('loading_completed', { ms: Math.round(performance.now() - t0) });
        setWorld(w);
      })
      .catch((e: unknown) => {
        const msg = e instanceof Error ? e.message : String(e);
        analytics.track('loading_failed', { error: msg });
        if (!cancelled) setError(msg);
      });
    return () => {
      cancelled = true;
      alive.current = false;
      unsub();
      w?.dispose();
      loader.dispose();
    };
  }, []);

  useEffect(() => {
    if (error) bootFailed(error);
  }, [error]);

  /** First framed frame with input bound: controls are ready; decor starts loading now. */
  const onReady = useCallback(
    (firstFrameMs: number) => {
      const loader = loaderRef.current;
      if (!world || !loader || !sceneReady(firstFrameMs)) return;
      if (import.meta.env.DEV) installDevHooks(world);
      const keys = decorKeys(SCENE_LOOK.preset === 'desert');
      if (!keys.length) return;
      decorStarted();
      const tex = texRef.current;
      const normal = tex ? loadSandNormal(tex).then(() => null, () => 'sandNormal') : Promise.resolve(null);
      Promise.all([loader.load(keys, { concurrency: DECOR_CONCURRENCY, strict: false }), normal])
        .then(([{ templates, failed }, normalFailed]) => {
          if (!alive.current) return loader.dispose();
          world.addDecor(templates);
          decorDone(Object.keys(templates).length, normalFailed ? [...failed, normalFailed] : failed);
        })
        .catch(() => decorDone(0, keys)); // decor is cosmetic: never blocks or breaks the game
    },
    [world],
  );

  if (error || !world) return null; // the static loader (game.html) shows loading / the error + retry
  return (
    <>
      <GameCanvas world={world} onAction={perform} onReady={onReady} />
      <Hud />
      {TEST_MODE && <TestPanel />}
    </>
  );
}
