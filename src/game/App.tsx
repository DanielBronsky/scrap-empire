import { useEffect, useState } from 'react';
import { LookSet } from '../asset-lab/styling/lookSet';
import { loadGameAssets } from './scene/assets';
import { loadDesertTextures } from './scene/desert';
import { SCENE_LOOK } from './scene/look';
import { GameCanvas } from './scene/GameCanvas';
import { World } from './scene/World';
import { analytics, gameStore } from './state/store';
import { perform, sceneDispatch } from './intents';
import { Hud } from './ui/Hud';
import { installDevHooks } from './devHooks';
import { TestPanel, TEST_MODE } from './ui/TestPanel';

export function App() {
  const [world, setWorld] = useState<World | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let w: World | null = null;
    let unsub = () => {};
    const looks = new LookSet();
    const t0 = performance.now();
    Promise.all([loadGameAssets(looks), SCENE_LOOK.preset === 'desert' ? loadDesertTextures() : null])
      .then(([templates, desert]) => {
        if (cancelled) {
          for (const t of desert ? Object.values(desert) : []) t.dispose();
          return looks.dispose(); // StrictMode double-mount / unmount during load
        }
        w = new World(templates, gameStore.getState(), sceneDispatch, desert);
        unsub = gameStore.subscribe((s) => w!.sync(s));
        analytics.track('loading_completed', { ms: Math.round(performance.now() - t0) });
        if (import.meta.env.DEV) installDevHooks(w);
        setWorld(w);
      })
      .catch((e: unknown) => {
        const msg = e instanceof Error ? e.message : String(e);
        analytics.track('loading_failed', { error: msg });
        if (!cancelled) setError(msg);
      });
    return () => {
      cancelled = true;
      unsub();
      w?.dispose();
      looks.dispose();
    };
  }, []);

  if (error) return <div className="loading error">Не удалось загрузить двор: {error}</div>;
  if (!world) return <div className="loading">Загрузка двора…</div>;
  return (
    <>
      <GameCanvas world={world} onAction={perform} />
      <Hud />
      {TEST_MODE && <TestPanel />}
    </>
  );
}
